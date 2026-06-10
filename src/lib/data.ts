import { sql } from './db';
import type { AppState, Module, User, ModuleItem, Progress, Results, TestResult } from '@/types';
import crypto from 'crypto';

/* ---------- helpers ---------- */
export function uid(prefix = 'id') {
  // Use the cryptographic UUID as the random portion to avoid Math.random() (CWE-338)
  return prefix + '_' + crypto.randomUUID().replace(/-/g, '').slice(0, 12);
}

/* ---------- schema once per process instance ---------- */
let _schemaReady = false;
export async function ensureSchemaOnce() {
  if (_schemaReady) return;
  await ensureSchema();
  _schemaReady = true;
}

/* ---------- fetch full state ---------- */
export async function fetchState(): Promise<AppState> {
  const [usersRows, modulesRows, itemsRows, assignRows, progressRows, resultsRows] = await Promise.all([
    sql`SELECT id, name, email, title, role, color FROM users ORDER BY role DESC, name ASC`,
    sql`SELECT id, title, emoji, color, archived, published, landing FROM modules ORDER BY created_at ASC`,
    sql`SELECT id, module_id, position, type, title, lesson, mc_config, open_config, file_config FROM module_items ORDER BY module_id, position ASC`,
    sql`SELECT user_id, module_id, EXTRACT(EPOCH FROM due_at)*1000 AS due_at FROM user_module_assignments`,
    sql`SELECT user_id, module_id, item_id FROM learner_progress`,
    sql`SELECT id, user_id, item_id, kind, EXTRACT(EPOCH FROM submitted_at)*1000 AS submitted_at, mc_answers, mc_score_pct, mc_passed, mc_correct_count, mc_total, answer_text, file_name, file_size, file_type, file_url, grade, feedback, EXTRACT(EPOCH FROM graded_at)*1000 AS graded_at, archived, EXTRACT(EPOCH FROM archived_at)*1000 AS archived_at, returned, EXTRACT(EPOCH FROM returned_at)*1000 AS returned_at FROM test_results`,
  ]);

  // Build assigned map (+ optional due dates)
  const assignedMap: Record<string, string[]> = {};
  const dueMap: Record<string, Record<string, number>> = {};
  for (const row of assignRows) {
    if (!assignedMap[row.user_id]) assignedMap[row.user_id] = [];
    assignedMap[row.user_id].push(row.module_id);
    if (row.due_at) {
      if (!dueMap[row.user_id]) dueMap[row.user_id] = {};
      dueMap[row.user_id][row.module_id] = Number(row.due_at);
    }
  }

  const users: User[] = usersRows.map((r) => ({
    id: r.id, name: r.name, email: r.email, title: r.title,
    role: r.role, color: r.color,
    assignedModules: assignedMap[r.id] || [],
    dueDates: dueMap[r.id] || {},
  }));

  // Build items map
  const itemsMap: Record<string, ModuleItem[]> = {};
  for (const r of itemsRows) {
    if (!itemsMap[r.module_id]) itemsMap[r.module_id] = [];
    const item: ModuleItem = {
      id: r.id, type: r.type, title: r.title,
    };
    if (r.lesson) item.lesson = r.lesson;
    if (r.mc_config) item.mc = r.mc_config;
    if (r.open_config) item.open = r.open_config;
    if (r.file_config) item.file = r.file_config;
    itemsMap[r.module_id].push(item);
  }

  const modules: Module[] = modulesRows.map((r) => ({
    id: r.id, title: r.title, emoji: r.emoji || '📘', color: r.color || '#1f6feb',
    archived: r.archived || false, published: r.published || false,
    landing: r.landing || {},
    items: itemsMap[r.id] || [],
  }));

  // Build progress: userId -> modId -> { completed[] }
  const progress: Progress = {};
  for (const r of progressRows) {
    if (!progress[r.user_id]) progress[r.user_id] = {};
    if (!progress[r.user_id][r.module_id]) progress[r.user_id][r.module_id] = { completed: [] };
    progress[r.user_id][r.module_id].completed.push(r.item_id);
  }

  // Build results: userId -> itemId -> TestResult
  const results: Results = {};
  for (const r of resultsRows) {
    if (!results[r.user_id]) results[r.user_id] = {};
    const res: TestResult = {
      id: r.id, kind: r.kind, itemId: r.item_id,
      submittedAt: r.submitted_at ? Number(r.submitted_at) : undefined,
      grade: r.grade !== null && r.grade !== undefined ? Number(r.grade) : null,
      feedback: r.feedback || '',
      gradedAt: r.graded_at ? Number(r.graded_at) : undefined,
      archived: r.archived || false,
      archivedAt: r.archived_at ? Number(r.archived_at) : undefined,
      returned: r.returned || false,
      returnedAt: r.returned_at ? Number(r.returned_at) : undefined,
    };
    if (r.kind === 'mc') {
      res.answers = r.mc_answers || [];
      res.scorePct = r.mc_score_pct || 0;
      res.passed = r.mc_passed || false;
      res.correctCount = r.mc_correct_count || 0;
      res.total = r.mc_total || 0;
    } else if (r.kind === 'open') {
      res.answerText = r.answer_text || '';
    } else if (r.kind === 'file') {
      res.fileName = r.file_name || '';
      res.fileSize = r.file_size || 0;
      res.fileType = r.file_type || '';
      res.fileUrl = r.file_url || undefined;
    }
    results[r.user_id][r.item_id] = res;
  }

  return { users, modules, progress, results };
}

/* ---------- schema creation ---------- */
export async function ensureSchema() {
  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT DEFAULT '',
      title TEXT DEFAULT '',
      role TEXT NOT NULL DEFAULT 'learner',
      color TEXT DEFAULT '#1f6feb',
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS modules (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      emoji TEXT DEFAULT '📘',
      color TEXT DEFAULT '#1f6feb',
      archived BOOLEAN NOT NULL DEFAULT FALSE,
      published BOOLEAN NOT NULL DEFAULT FALSE,
      landing JSONB DEFAULT '{}',
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS user_module_assignments (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      module_id TEXT NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
      due_at TIMESTAMPTZ,
      PRIMARY KEY (user_id, module_id)
    )
  `;
  // Migration for databases created before due dates existed
  await sql`ALTER TABLE user_module_assignments ADD COLUMN IF NOT EXISTS due_at TIMESTAMPTZ`;
  await sql`
    CREATE TABLE IF NOT EXISTS module_items (
      id TEXT PRIMARY KEY,
      module_id TEXT NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
      position INTEGER NOT NULL DEFAULT 0,
      type TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      lesson JSONB,
      mc_config JSONB,
      open_config JSONB,
      file_config JSONB
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS learner_progress (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      module_id TEXT NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
      item_id TEXT NOT NULL,
      completed_at TIMESTAMPTZ DEFAULT NOW(),
      PRIMARY KEY (user_id, item_id)
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS test_results (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      item_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      submitted_at TIMESTAMPTZ DEFAULT NOW(),
      mc_answers JSONB,
      mc_score_pct INTEGER,
      mc_passed BOOLEAN,
      mc_correct_count INTEGER,
      mc_total INTEGER,
      answer_text TEXT,
      file_name TEXT,
      file_size INTEGER,
      file_type TEXT,
      file_url TEXT,
      grade INTEGER,
      feedback TEXT DEFAULT '',
      graded_at TIMESTAMPTZ,
      archived BOOLEAN NOT NULL DEFAULT FALSE,
      archived_at TIMESTAMPTZ
    )
  `;
  // Migration for databases created before "return for revision" existed
  await sql`ALTER TABLE test_results ADD COLUMN IF NOT EXISTS returned BOOLEAN NOT NULL DEFAULT FALSE`;
  await sql`ALTER TABLE test_results ADD COLUMN IF NOT EXISTS returned_at TIMESTAMPTZ`;
}

/* ---------- seed ---------- */
export async function seedDatabase() {
  await ensureSchema();
  await sql`TRUNCATE test_results, learner_progress, user_module_assignments, module_items, modules, users CASCADE`;

  const now = Date.now();
  const day = 86400000;

  const modWelcomeId = 'mod_welcome';
  const modPoliciesId = 'mod_policies';
  const modBenefitsId = 'mod_benefits';
  const modTechId = 'mod_tech';
  const modHybridId = 'mod_hybrid';

  // Modules
  await sql`INSERT INTO modules (id, title, emoji, color, published, landing) VALUES
    (${modWelcomeId}, 'Bienvenida a Northwind', '🚀', '#1f6feb', true,
     ${JSON.stringify({ title: 'Bienvenida a Northwind', tagline: 'Tu primera semana, sin complicaciones', intro: '# Bienvenida\n\nNos alegra mucho que estés aquí. Este módulo es tu punto de partida: un recorrido rápido por la empresa, nuestros valores y las personas y herramientas que te ayudarán a dar lo mejor de ti.\n\nVe a tu propio ritmo. Puedes repasar cualquier lección cuando quieras, y tu progreso se guarda automáticamente.' })}),
    (${modPoliciesId}, 'Políticas y conducta laboral', '📋', '#7c3aed', true,
     ${JSON.stringify({ title: 'Políticas y conducta laboral', tagline: 'Las reglas que nos mantienen como un gran lugar para trabajar', intro: '## Política de empresa\n\nEstas políticas te protegen a ti y a tus colegas. Las mantenemos breves y humanas.' })}),
    (${modBenefitsId}, 'Beneficios y nómina', '⭐', '#059669', true,
     ${JSON.stringify({ title: 'Beneficios esenciales', tagline: 'Cobra correctamente y aprovecha al máximo tus ventajas', intro: '## Tus beneficios\n\nUna guía rápida para inscribirte en los beneficios y entender tu nómina.' })}),
    (${modTechId}, 'Tecnología y seguridad digital', '🔒', '#dc2626', true,
     ${JSON.stringify({ title: 'Tecnología y seguridad digital', tagline: 'Protege tu cuenta y trabaja con las herramientas correctas', intro: '## Seguridad digital\n\nEste módulo cubre las políticas y mejores prácticas de seguridad informática en Northwind. Completarlo es obligatorio antes de tu primera semana.' })}),
    (${modHybridId}, 'Trabajo híbrido y oficina', '🏢', '#0891b2', false,
     ${JSON.stringify({ title: 'Trabajo híbrido y oficina', tagline: 'Cómo aprovechar al máximo los días de oficina y los remotos', intro: '## Trabajo híbrido\n\n**Borrador en preparación.** Este módulo explica la política híbrida de Northwind: días núcleo, reserva de escritorios y buenas prácticas de reuniones mixtas.' })})
  `;

  // Items — mod_welcome
  await sql`INSERT INTO module_items (id, module_id, position, type, title, lesson) VALUES
    ('les_about', ${modWelcomeId}, 0, 'lesson', 'Acerca de Northwind',
     ${JSON.stringify({ videoUrl: '', body: '# Acerca de Northwind\n\nFundada en **2009**, Northwind crea software de logística en el que confían más de **4.000 empresas** en todo el mundo.\n\n## En cifras\n- **2009** — fundación\n- **640** — personas hoy\n- **4.000+** — clientes\n- **3** — continentes\n\n> "La claridad vence al ingenio." — nuestro primer principio de diseño.' })})`;
  await sql`INSERT INTO module_items (id, module_id, position, type, title, lesson) VALUES
    ('les_values', ${modWelcomeId}, 1, 'lesson', 'Nuestros valores',
     ${JSON.stringify({ videoUrl: '', body: '# Nuestros valores\n\n## 1. Primero el cliente, siempre\n\n## 2. La claridad vence al ingenio\n\n## 3. Hazte dueño del resultado\n\n## 4. Crecer juntos\n\n---\nTenlos a mano — aparecerán en tu evaluación.' })})`;
  await sql`INSERT INTO module_items (id, module_id, position, type, title, mc_config) VALUES
    ('tst_values_mc', ${modWelcomeId}, 2, 'mc', 'Evaluación de valores',
     ${JSON.stringify({ passPct: 70, questions: [{ text: '¿En qué año se fundó Northwind?', options: ['2005', '2009', '2014', '2019'], correct: 1, explanation: 'Northwind se fundó en 2009.' }, { text: '¿Cuál es uno de los valores de Northwind?', options: ['Muévete rápido y rompe cosas', 'La claridad vence al ingenio', 'El beneficio por encima de todo', 'Cerrar ventas siempre'], correct: 1 }, { text: 'La pregunta guía en una decisión es:', options: ['¿Qué es lo más barato?', '¿Qué haría el CEO?', '¿Qué ayudaría al cliente ahora mismo?', '¿Qué es lo más rápido?'], correct: 2 }, { text: 'El feedback en Northwind:', options: ['Solo se da de arriba abajo', 'Se da con generosidad, se recibe sin ego', 'Solo en evaluaciones anuales', 'Es opcional'], correct: 1 }] })})`;
  await sql`INSERT INTO module_items (id, module_id, position, type, title, lesson) VALUES
    ('les_tools', ${modWelcomeId}, 3, 'lesson', 'Herramientas y cuentas',
     ${JSON.stringify({ videoUrl: '', body: '# Herramientas y cuentas\n\n## Herramientas principales\n1. **Correo y Calendario** — tu dirección @northwind.com\n2. **Slack** — únete primero a *#new-here*\n3. **Notion** — documentos y wikis\n4. **Okta** — inicio de sesión único\n\n## Checklist del primer día\n- [ ] Inicia sesión en Okta\n- [ ] Pon foto en Slack\n- [ ] Saluda en *#new-here*' })})`;
  await sql`INSERT INTO module_items (id, module_id, position, type, title, open_config) VALUES
    ('tst_setup_open', ${modWelcomeId}, 4, 'open', 'Reflexión: tus objetivos',
     ${JSON.stringify({ prompt: 'En unas pocas frases, describe algo que esperas aprender o lograr en tus primeros 90 días en Northwind.', maxScore: 10 })})`;
  await sql`INSERT INTO module_items (id, module_id, position, type, title, file_config) VALUES
    ('tst_signed_policy', ${modWelcomeId}, 5, 'file', 'Entrega: acuse del manual firmado',
     ${JSON.stringify({ instructions: 'Descarga el acuse del Manual del Empleado, fírmalo y sube el PDF completado.', maxScore: 5, accept: '.pdf,.png,.jpg,.jpeg' })})`;

  // Items — mod_policies
  await sql`INSERT INTO module_items (id, module_id, position, type, title, lesson) VALUES
    ('les_conduct', ${modPoliciesId}, 0, 'lesson', 'Código de conducta',
     ${JSON.stringify({ videoUrl: '', body: '# Código de conducta\n\nNos tratamos con **respeto, honestidad y buena fe**.\n\n## En la práctica\n- Asume buena intención\n- Discrepa sin ser desagradable\n- Mantén confidencial la información confidencial\n\n## Cómo plantear preocupaciones\nSi algo te parece mal, puedes plantearlo a tu responsable, a **People Ops** o a nuestra línea anónima.' })})`;
  await sql`INSERT INTO module_items (id, module_id, position, type, title, mc_config) VALUES
    ('tst_conduct_mc', ${modPoliciesId}, 1, 'mc', 'Evaluación de conducta',
     ${JSON.stringify({ passPct: 80, questions: [{ text: '¿Con quién puedes plantear una preocupación?', options: ['Solo tu responsable', 'Responsable, People Ops o línea anónima', 'Con nadie', 'Solo RR. HH. por correo'], correct: 1 }, { text: 'Las represalias contra quien plantea una preocupación son:', options: ['Permitidas si se justifican', 'Nunca toleradas', 'Decisión del responsable', 'Toleradas una vez'], correct: 1 }] })})`;

  // Items — mod_policies (extra)
  await sql`INSERT INTO module_items (id, module_id, position, type, title, lesson) VALUES
    ('les_harassment', ${modPoliciesId}, 2, 'lesson', 'Política anti-acoso',
     ${JSON.stringify({ videoUrl: '', body: '# Política anti-acoso\n\nNorthwind tiene **cero tolerancia** hacia el acoso de cualquier tipo — verbal, físico o digital.\n\n## Qué constituye acoso\n- Comentarios ofensivos sobre identidad personal\n- Contacto físico no deseado\n- Mensajes o imágenes inapropiados\n\n## Cómo reportarlo\nContacta a People Ops (people@northwind.com) o usa la línea anónima. Todas las denuncias son confidenciales.' })})`;
  await sql`INSERT INTO module_items (id, module_id, position, type, title, open_config) VALUES
    ('tst_conduct_open', ${modPoliciesId}, 3, 'open', 'Escenario: ¿qué harías?',
     ${JSON.stringify({ prompt: 'Un colega te cuenta que recibe mensajes incómodos de otro compañero en el chat de trabajo, pero tiene miedo de denunciarlo. ¿Cómo le aconsejarías actuar y qué recursos le ofrecerías?', maxScore: 10 })})`;

  // Items — mod_benefits
  await sql`INSERT INTO module_items (id, module_id, position, type, title, lesson) VALUES
    ('les_benefits', ${modBenefitsId}, 0, 'lesson', 'Tus beneficios de un vistazo',
     ${JSON.stringify({ videoUrl: '', body: '# Tus beneficios de un vistazo\n\n## Salud\nMédico, dental y de visión — Northwind cubre el **90%** de las primas.\n\n## Vacaciones\n- PTO **ilimitado**\n- 12 días festivos\n- 16 semanas de permiso parental remunerado\n\n## Jubilación\nPlan 401(k) con **aportación equivalente del 4%**.' })})`;
  await sql`INSERT INTO module_items (id, module_id, position, type, title, mc_config) VALUES
    ('tst_benefits_mc', ${modBenefitsId}, 1, 'mc', 'Evaluación de beneficios',
     ${JSON.stringify({ passPct: 70, questions: [{ text: '¿Qué porcentaje de las primas de salud cubre Northwind?', options: ['50%', '75%', '90%', '100%'], correct: 2 }, { text: '¿Cuántas semanas de permiso parental ofrece Northwind?', options: ['8 semanas', '12 semanas', '16 semanas', '20 semanas'], correct: 2 }, { text: '¿Cuánto aporta Northwind al plan 401(k)?', options: ['2%', '4%', '6%', 'No aporta'], correct: 1 }] })})`;
  await sql`INSERT INTO module_items (id, module_id, position, type, title, file_config) VALUES
    ('tst_benefits_form', ${modBenefitsId}, 2, 'file', 'Entrega: formulario de inscripción',
     ${JSON.stringify({ instructions: 'Descarga y completa el formulario de inscripción de beneficios. Fírmalo y súbelo en PDF.', maxScore: 5, accept: '.pdf,.png,.jpg,.jpeg' })})`;

  // Items — mod_tech
  await sql`INSERT INTO module_items (id, module_id, position, type, title, lesson) VALUES
    ('les_passwords', ${modTechId}, 0, 'lesson', 'Contraseñas y autenticación',
     ${JSON.stringify({ videoUrl: '', body: '# Contraseñas y autenticación\n\n## Reglas de contraseñas en Northwind\n- Mínimo **14 caracteres**\n- Usa un **gestor de contraseñas** (1Password está disponible para todos)\n- Nunca reutilices contraseñas\n\n## Autenticación de dos factores (2FA)\nObligatoria en todas las cuentas corporativas. Usa la app Okta Verify.\n\n> Si sospechas que tu cuenta fue comprometida, notifica a Security (security@northwind.com) de inmediato.' })})`;
  await sql`INSERT INTO module_items (id, module_id, position, type, title, lesson) VALUES
    ('les_phishing', ${modTechId}, 1, 'lesson', 'Phishing y ingeniería social',
     ${JSON.stringify({ videoUrl: '', body: '# Phishing y ingeniería social\n\n## Señales de alerta\n- Urgencia inusual ("¡actúa ahora!")\n- Remitente desconocido con dominio parecido al real\n- Links que no coinciden con la URL real\n- Solicitudes de credenciales por correo\n\n## Qué hacer\n1. **No hagas clic** en links sospechosos\n2. Reenvía el correo a security@northwind.com\n3. Si hiciste clic accidentalmente, notifica al equipo de seguridad\n\n## Regla de oro\nNorthwind **nunca** te pedirá tu contraseña por correo o chat.' })})`;
  await sql`INSERT INTO module_items (id, module_id, position, type, title, mc_config) VALUES
    ('tst_tech_mc', ${modTechId}, 2, 'mc', 'Evaluación de seguridad digital',
     ${JSON.stringify({ passPct: 80, questions: [{ text: '¿Cuántos caracteres mínimo debe tener una contraseña en Northwind?', options: ['8', '10', '12', '14'], correct: 3, explanation: 'Las contraseñas deben tener al menos 14 caracteres.' }, { text: '¿Qué gestor de contraseñas provee Northwind?', options: ['LastPass', '1Password', 'Bitwarden', 'Dashlane'], correct: 1 }, { text: 'Si recibes un correo sospechoso, debes:', options: ['Ignorarlo', 'Reenviarlo a security@northwind.com', 'Borrarlo sin más', 'Contestarlo pidiendo más información'], correct: 1 }, { text: 'La 2FA (autenticación de dos factores) en Northwind es:', options: ['Opcional', 'Recomendada pero no obligatoria', 'Obligatoria en todas las cuentas corporativas', 'Solo para administradores'], correct: 2 }] })})`;
  await sql`INSERT INTO module_items (id, module_id, position, type, title, open_config) VALUES
    ('tst_tech_open', ${modTechId}, 3, 'open', 'Caso de estudio: incidente de seguridad',
     ${JSON.stringify({ prompt: 'Describes un correo electrónico que recibiste de "IT Support" pidiendo que hagas clic en un enlace para "verificar tu cuenta". El enlace lleva a una página muy similar a la de Okta pero con una URL ligeramente distinta. ¿Qué pasos seguirías?', maxScore: 10 })})`;
  await sql`INSERT INTO module_items (id, module_id, position, type, title, file_config) VALUES
    ('tst_tech_cert', ${modTechId}, 4, 'file', 'Entrega: confirmación de configuración 2FA',
     ${JSON.stringify({ instructions: 'Toma una captura de pantalla de tu app Okta Verify con 2FA activo y súbela aquí como confirmación de que completaste la configuración.', maxScore: 5, accept: '.pdf,.png,.jpg,.jpeg' })})`;

  // Items — mod_hybrid (draft module: demos the publish workflow)
  await sql`INSERT INTO module_items (id, module_id, position, type, title, lesson) VALUES
    ('les_hybrid_policy', ${modHybridId}, 0, 'lesson', 'La política híbrida de Northwind',
     ${JSON.stringify({ videoUrl: '', body: '# Política híbrida\n\n## Días núcleo\nMartes y jueves son **días núcleo**: todo el equipo está en la oficina.\n\n## Reserva de escritorio\nReserva tu sitio en la app de oficina antes de las 18:00 del día anterior.\n\n## Reuniones mixtas\n- Una persona remota = reunión remota para todos\n- Cámaras encendidas en reuniones de equipo' })})`;
  await sql`INSERT INTO module_items (id, module_id, position, type, title, mc_config) VALUES
    ('tst_hybrid_mc', ${modHybridId}, 1, 'mc', 'Evaluación de trabajo híbrido',
     ${JSON.stringify({ passPct: 70, questions: [{ text: '¿Cuáles son los días núcleo en Northwind?', options: ['Lunes y miércoles', 'Martes y jueves', 'Miércoles y viernes', 'Todos los días'], correct: 1 }, { text: 'Si una persona asiste en remoto a una reunión:', options: ['Se le graba y la ve después', 'La reunión pasa a ser remota para todos', 'Participa solo por chat', 'No puede participar'], correct: 1 }] })})`;

  // Users
  const users = [
    { id: 'u_admin', name: 'Dana Cohen', email: 'dana@northwind.com', title: 'Líder de Operaciones de Personal', role: 'admin', color: '#1f6feb' },
    { id: 'u_maya', name: 'Maya Levi', email: 'maya@northwind.com', title: 'Ingeniera de Software', role: 'learner', color: '#0e7490' },
    { id: 'u_jonah', name: 'Jonah Adler', email: 'jonah@northwind.com', title: 'Ejecutivo de Cuentas', role: 'learner', color: '#9333ea' },
    { id: 'u_priya', name: 'Priya Sharma', email: 'priya@northwind.com', title: 'Diseñadora de Producto', role: 'learner', color: '#c2410c' },
    { id: 'u_tom', name: 'Tom Becker', email: 'tom@northwind.com', title: 'Especialista de Soporte', role: 'learner', color: '#15803d' },
    { id: 'u_lena', name: 'Lena Ortiz', email: 'lena@northwind.com', title: 'Gerente de Marketing', role: 'learner', color: '#be123c' },
    { id: 'u_carlos', name: 'Carlos Mendez', email: 'carlos@northwind.com', title: 'Analista de Datos', role: 'learner', color: '#d97706' },
    { id: 'u_sara', name: 'Sara Nilsson', email: 'sara@northwind.com', title: 'Gerente de Proyectos', role: 'learner', color: '#7c3aed' },
  ];
  for (const u of users) {
    await sql`INSERT INTO users (id, name, email, title, role, color) VALUES (${u.id}, ${u.name}, ${u.email}, ${u.title}, ${u.role}, ${u.color})`;
  }

  // Assignments — third element is an optional due date (epoch ms)
  const assignments: [string, string, number | null][] = [
    ['u_maya', modWelcomeId, null], ['u_maya', modPoliciesId, now + day * 10], ['u_maya', modBenefitsId, null], ['u_maya', modTechId, now + day * 5],
    ['u_jonah', modWelcomeId, now - day * 2], ['u_jonah', modPoliciesId, now + day * 2], ['u_jonah', modTechId, now + day * 7],
    ['u_priya', modWelcomeId, null], ['u_priya', modBenefitsId, now + day * 14], ['u_priya', modTechId, now + day * 5],
    ['u_tom', modWelcomeId, now + day * 3], ['u_tom', modPoliciesId, now + day * 3], ['u_tom', modTechId, now + day * 12],
    ['u_lena', modWelcomeId, null], ['u_lena', modPoliciesId, null], ['u_lena', modBenefitsId, null], ['u_lena', modTechId, now + day],
    ['u_carlos', modWelcomeId, now + day * 4], ['u_carlos', modPoliciesId, now + day * 9], ['u_carlos', modTechId, now - day],
    ['u_sara', modWelcomeId, null], ['u_sara', modBenefitsId, now + day * 6], ['u_sara', modTechId, now + day * 6],
  ];
  for (const [userId, modId, dueAt] of assignments) {
    await sql`INSERT INTO user_module_assignments (user_id, module_id, due_at)
      VALUES (${userId}, ${modId}, ${dueAt ? new Date(dueAt).toISOString() : null}) ON CONFLICT DO NOTHING`;
  }

  // Progress
  const progressItems: [string, string, string][] = [
    // Maya — welcome complete, partial policies, started tech
    ['u_maya', modWelcomeId, 'les_about'], ['u_maya', modWelcomeId, 'les_values'],
    ['u_maya', modWelcomeId, 'tst_values_mc'], ['u_maya', modWelcomeId, 'les_tools'],
    ['u_maya', modWelcomeId, 'tst_setup_open'], ['u_maya', modWelcomeId, 'tst_signed_policy'],
    ['u_maya', modPoliciesId, 'les_conduct'], ['u_maya', modPoliciesId, 'tst_conduct_mc'],
    ['u_maya', modTechId, 'les_passwords'], ['u_maya', modTechId, 'les_phishing'],
    // Jonah — partial welcome, partial tech
    ['u_jonah', modWelcomeId, 'les_about'], ['u_jonah', modWelcomeId, 'les_values'],
    ['u_jonah', modWelcomeId, 'tst_values_mc'],
    ['u_jonah', modTechId, 'les_passwords'],
    // Priya — most of welcome, started tech
    ['u_priya', modWelcomeId, 'les_about'], ['u_priya', modWelcomeId, 'les_values'],
    ['u_priya', modWelcomeId, 'tst_values_mc'], ['u_priya', modWelcomeId, 'les_tools'],
    ['u_priya', modWelcomeId, 'tst_setup_open'],
    ['u_priya', modTechId, 'les_passwords'], ['u_priya', modTechId, 'les_phishing'],
    ['u_priya', modTechId, 'tst_tech_mc'],
    // Tom — just started
    ['u_tom', modWelcomeId, 'les_about'],
    ['u_tom', modPoliciesId, 'les_conduct'],
    // Lena — welcome complete, good progress across modules
    ['u_lena', modWelcomeId, 'les_about'], ['u_lena', modWelcomeId, 'les_values'],
    ['u_lena', modWelcomeId, 'tst_values_mc'], ['u_lena', modWelcomeId, 'les_tools'],
    ['u_lena', modWelcomeId, 'tst_setup_open'], ['u_lena', modWelcomeId, 'tst_signed_policy'],
    ['u_lena', modPoliciesId, 'les_conduct'], ['u_lena', modPoliciesId, 'tst_conduct_mc'],
    ['u_lena', modBenefitsId, 'les_benefits'], ['u_lena', modBenefitsId, 'tst_benefits_mc'],
    ['u_lena', modTechId, 'les_passwords'], ['u_lena', modTechId, 'les_phishing'],
    ['u_lena', modTechId, 'tst_tech_mc'],
    // Carlos — new hire, just started
    ['u_carlos', modWelcomeId, 'les_about'], ['u_carlos', modWelcomeId, 'les_values'],
    ['u_carlos', modTechId, 'les_passwords'],
    // Sara — completed welcome, started tech
    ['u_sara', modWelcomeId, 'les_about'], ['u_sara', modWelcomeId, 'les_values'],
    ['u_sara', modWelcomeId, 'tst_values_mc'], ['u_sara', modWelcomeId, 'les_tools'],
    ['u_sara', modWelcomeId, 'tst_setup_open'],
    ['u_sara', modTechId, 'les_passwords'], ['u_sara', modTechId, 'les_phishing'],
  ];
  for (const [userId, modId, itemId] of progressItems) {
    await sql`INSERT INTO learner_progress (user_id, module_id, item_id, completed_at) VALUES (${userId}, ${modId}, ${itemId}, to_timestamp(${(now - day * 3) / 1000})) ON CONFLICT DO NOTHING`;
  }

  // Test results
  // Maya
  await sql`INSERT INTO test_results (id, user_id, item_id, kind, submitted_at, mc_answers, mc_score_pct, mc_passed, mc_correct_count, mc_total) VALUES
    (${uid('r')}, 'u_maya', 'tst_values_mc', 'mc', to_timestamp(${(now - day * 2) / 1000}), '[1,1,2,1]', 100, true, 4, 4)`;
  await sql`INSERT INTO test_results (id, user_id, item_id, kind, submitted_at, answer_text, grade, feedback, graded_at) VALUES
    (${uid('r')}, 'u_maya', 'tst_setup_open', 'open', to_timestamp(${(now - day) / 1000}), 'Quiero lanzar mi primera funcionalidad en 90 días.', 9, 'Gran objetivo.', to_timestamp(${(now - day / 2) / 1000}))`;
  await sql`INSERT INTO test_results (id, user_id, item_id, kind, submitted_at, file_name, file_size, file_type, grade, feedback, graded_at) VALUES
    (${uid('r')}, 'u_maya', 'tst_signed_policy', 'file', to_timestamp(${(now - 7200000) / 1000}), 'acuse_firmado.pdf', 184320, 'application/pdf', 5, '¡Gracias Maya!', to_timestamp(${(now - 3600000) / 1000}))`;
  await sql`INSERT INTO test_results (id, user_id, item_id, kind, submitted_at, mc_answers, mc_score_pct, mc_passed, mc_correct_count, mc_total) VALUES
    (${uid('r')}, 'u_maya', 'tst_conduct_mc', 'mc', to_timestamp(${(now - day) / 1000}), '[1,1]', 100, true, 2, 2)`;
  // Jonah
  await sql`INSERT INTO test_results (id, user_id, item_id, kind, submitted_at, mc_answers, mc_score_pct, mc_passed, mc_correct_count, mc_total) VALUES
    (${uid('r')}, 'u_jonah', 'tst_values_mc', 'mc', to_timestamp(${(now - day * 3) / 1000}), '[1,0,2,0]', 50, false, 2, 4)`;
  await sql`INSERT INTO test_results (id, user_id, item_id, kind, submitted_at, mc_answers, mc_score_pct, mc_passed, mc_correct_count, mc_total) VALUES
    (${uid('r')}, 'u_jonah', 'tst_values_mc', 'mc', to_timestamp(${(now - day * 2) / 1000}), '[1,1,2,1]', 100, true, 4, 4)`;
  await sql`INSERT INTO test_results (id, user_id, item_id, kind, submitted_at, answer_text) VALUES
    (${uid('r')}, 'u_jonah', 'tst_conduct_open', 'open', to_timestamp(${(now - 3600000) / 1000}), 'Le diría que hable primero con su responsable directo y que sepa que People Ops también puede ayudarle. Existe la línea anónima si no se siente cómodo. Le acompañaría en el proceso.')`;
  // Priya
  await sql`INSERT INTO test_results (id, user_id, item_id, kind, submitted_at, mc_answers, mc_score_pct, mc_passed, mc_correct_count, mc_total) VALUES
    (${uid('r')}, 'u_priya', 'tst_values_mc', 'mc', to_timestamp(${(now - day * 2) / 1000}), '[1,1,2,1]', 100, true, 4, 4)`;
  await sql`INSERT INTO test_results (id, user_id, item_id, kind, submitted_at, answer_text, grade, feedback) VALUES
    (${uid('r')}, 'u_priya', 'tst_setup_open', 'open', to_timestamp(${(now - 3600000) / 1000}), 'Rediseñar el flujo de alta de transportistas.', NULL, '')`;
  await sql`INSERT INTO test_results (id, user_id, item_id, kind, submitted_at, mc_answers, mc_score_pct, mc_passed, mc_correct_count, mc_total) VALUES
    (${uid('r')}, 'u_priya', 'tst_tech_mc', 'mc', to_timestamp(${(now - day) / 1000}), '[3,1,1,2]', 100, true, 4, 4)`;
  await sql`INSERT INTO test_results (id, user_id, item_id, kind, submitted_at, answer_text) VALUES
    (${uid('r')}, 'u_priya', 'tst_tech_open', 'open', to_timestamp(${(now - 7200000) / 1000}), 'Primero no haría clic en ningún enlace. Verificaría el remitente y la URL. Reenviaría el correo a security@northwind.com y esperaría instrucciones. Si hubiera hecho clic, lo notificaría de inmediato.')`;
  // Lena
  await sql`INSERT INTO test_results (id, user_id, item_id, kind, submitted_at, mc_answers, mc_score_pct, mc_passed, mc_correct_count, mc_total) VALUES
    (${uid('r')}, 'u_lena', 'tst_values_mc', 'mc', to_timestamp(${(now - day * 2) / 1000}), '[1,1,2,1]', 100, true, 4, 4)`;
  await sql`INSERT INTO test_results (id, user_id, item_id, kind, submitted_at, answer_text, grade, feedback, graded_at) VALUES
    (${uid('r')}, 'u_lena', 'tst_setup_open', 'open', to_timestamp(${(now - day * 2) / 1000}), 'Lanzar una campaña de marketing de principio a fin.', 8, 'Me encanta.', to_timestamp(${(now - day) / 1000}))`;
  await sql`INSERT INTO test_results (id, user_id, item_id, kind, submitted_at, file_name, file_size, file_type, grade, feedback, graded_at, archived, archived_at) VALUES
    (${uid('r')}, 'u_lena', 'tst_signed_policy', 'file', to_timestamp(${(now - day * 2) / 1000}), 'acuse.pdf', 96000, 'application/pdf', 5, '¡Recibido!', to_timestamp(${(now - day) / 1000}), true, to_timestamp(${(now - day + 3600000) / 1000}))`;
  await sql`INSERT INTO test_results (id, user_id, item_id, kind, submitted_at, mc_answers, mc_score_pct, mc_passed, mc_correct_count, mc_total) VALUES
    (${uid('r')}, 'u_lena', 'tst_conduct_mc', 'mc', to_timestamp(${(now - day) / 1000}), '[1,1]', 100, true, 2, 2)`;
  await sql`INSERT INTO test_results (id, user_id, item_id, kind, submitted_at, mc_answers, mc_score_pct, mc_passed, mc_correct_count, mc_total) VALUES
    (${uid('r')}, 'u_lena', 'tst_benefits_mc', 'mc', to_timestamp(${(now - day) / 1000}), '[2,2,1]', 100, true, 3, 3)`;
  await sql`INSERT INTO test_results (id, user_id, item_id, kind, submitted_at, mc_answers, mc_score_pct, mc_passed, mc_correct_count, mc_total) VALUES
    (${uid('r')}, 'u_lena', 'tst_tech_mc', 'mc', to_timestamp(${(now - 3600000) / 1000}), '[3,1,1,2]', 100, true, 4, 4)`;
  // Carlos — includes a low-graded open answer with feedback, ready to demo resubmission
  await sql`INSERT INTO test_results (id, user_id, item_id, kind, submitted_at, mc_answers, mc_score_pct, mc_passed, mc_correct_count, mc_total) VALUES
    (${uid('r')}, 'u_carlos', 'tst_values_mc', 'mc', to_timestamp(${(now - 3600000) / 1000}), '[0,1,2,0]', 50, false, 2, 4)`;
  await sql`INSERT INTO test_results (id, user_id, item_id, kind, submitted_at, answer_text, grade, feedback, graded_at) VALUES
    (${uid('r')}, 'u_carlos', 'tst_setup_open', 'open', to_timestamp(${(now - day) / 1000}), 'Aprender SQL.', 3, 'Gracias Carlos, pero me gustaría ver un objetivo más concreto: ¿qué quieres lograr con SQL en 90 días y cómo lo medirías? Puedes volver a entregarlo.', to_timestamp(${(now - day / 2) / 1000}))`;
  // Tom — pending file submission for the grading queue demo
  await sql`INSERT INTO test_results (id, user_id, item_id, kind, submitted_at, file_name, file_size, file_type) VALUES
    (${uid('r')}, 'u_tom', 'tst_signed_policy', 'file', to_timestamp(${(now - 5400000) / 1000}), 'manual_firmado_tom.pdf', 215040, 'application/pdf')`;
  // Sara
  await sql`INSERT INTO test_results (id, user_id, item_id, kind, submitted_at, mc_answers, mc_score_pct, mc_passed, mc_correct_count, mc_total) VALUES
    (${uid('r')}, 'u_sara', 'tst_values_mc', 'mc', to_timestamp(${(now - day) / 1000}), '[1,1,2,1]', 100, true, 4, 4)`;
  await sql`INSERT INTO test_results (id, user_id, item_id, kind, submitted_at, answer_text) VALUES
    (${uid('r')}, 'u_sara', 'tst_setup_open', 'open', to_timestamp(${(now - 7200000) / 1000}), 'Mi objetivo es liderar la planificación del Q3 y asegurarme de que todos los equipos tengan visibilidad clara del estado de sus proyectos.')`;
}
