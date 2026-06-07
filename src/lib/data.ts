import { sql } from './db';
import type { AppState, Module, User, ModuleItem, Progress, Results, TestResult } from '@/types';

/* ---------- helpers ---------- */
export function uid(prefix = 'id') {
  return prefix + '_' + Math.random().toString(36).slice(2, 9);
}

/* ---------- fetch full state ---------- */
export async function fetchState(): Promise<AppState> {
  const [usersRows, modulesRows, itemsRows, assignRows, progressRows, resultsRows] = await Promise.all([
    sql`SELECT id, name, email, title, role, color FROM users ORDER BY role DESC, name ASC`,
    sql`SELECT id, title, emoji, color, archived, published, landing FROM modules ORDER BY created_at ASC`,
    sql`SELECT id, module_id, position, type, title, lesson, mc_config, open_config, file_config FROM module_items ORDER BY module_id, position ASC`,
    sql`SELECT user_id, module_id FROM user_module_assignments`,
    sql`SELECT user_id, module_id, item_id FROM learner_progress`,
    sql`SELECT id, user_id, item_id, kind, EXTRACT(EPOCH FROM submitted_at)*1000 AS submitted_at, mc_answers, mc_score_pct, mc_passed, mc_correct_count, mc_total, answer_text, file_name, file_size, file_type, file_url, grade, feedback, EXTRACT(EPOCH FROM graded_at)*1000 AS graded_at, archived, EXTRACT(EPOCH FROM archived_at)*1000 AS archived_at FROM test_results`,
  ]);

  // Build assigned map
  const assignedMap: Record<string, string[]> = {};
  for (const row of assignRows) {
    if (!assignedMap[row.user_id]) assignedMap[row.user_id] = [];
    assignedMap[row.user_id].push(row.module_id);
  }

  const users: User[] = usersRows.map((r) => ({
    id: r.id, name: r.name, email: r.email, title: r.title,
    role: r.role, color: r.color,
    assignedModules: assignedMap[r.id] || [],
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
      archived: r.archived || false,
      archivedAt: r.archived_at ? Number(r.archived_at) : undefined,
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
      PRIMARY KEY (user_id, module_id)
    )
  `;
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

  // Modules
  await sql`INSERT INTO modules (id, title, emoji, color, published, landing) VALUES
    (${modWelcomeId}, 'Bienvenida a Northwind', '🚀', '#1f6feb', true,
     ${JSON.stringify({ title: 'Bienvenida a Northwind', tagline: 'Tu primera semana, sin complicaciones', intro: '# Bienvenida\n\nNos alegra mucho que estés aquí. Este módulo es tu punto de partida: un recorrido rápido por la empresa, nuestros valores y las personas y herramientas que te ayudarán a dar lo mejor de ti.\n\nVe a tu propio ritmo. Puedes repasar cualquier lección cuando quieras, y tu progreso se guarda automáticamente.' })}),
    (${modPoliciesId}, 'Políticas y conducta laboral', '📋', '#7c3aed', true,
     ${JSON.stringify({ title: 'Políticas y conducta laboral', tagline: 'Las reglas que nos mantienen como un gran lugar para trabajar', intro: '## Política de empresa\n\nEstas políticas te protegen a ti y a tus colegas. Las mantenemos breves y humanas.' })}),
    (${modBenefitsId}, 'Beneficios y nómina', '⭐', '#059669', true,
     ${JSON.stringify({ title: 'Beneficios esenciales', tagline: 'Cobra correctamente y aprovecha al máximo tus ventajas', intro: '## Tus beneficios\n\nUna guía rápida para inscribirte en los beneficios y entender tu nómina.' })})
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

  // Items — mod_benefits
  await sql`INSERT INTO module_items (id, module_id, position, type, title, lesson) VALUES
    ('les_benefits', ${modBenefitsId}, 0, 'lesson', 'Tus beneficios de un vistazo',
     ${JSON.stringify({ videoUrl: '', body: '# Tus beneficios de un vistazo\n\n## Salud\nMédico, dental y de visión — Northwind cubre el **90%** de las primas.\n\n## Vacaciones\n- PTO **ilimitado**\n- 12 días festivos\n- 16 semanas de permiso parental remunerado\n\n## Jubilación\nPlan 401(k) con **aportación equivalente del 4%**.' })})`;

  // Users
  const users = [
    { id: 'u_admin', name: 'Dana Cohen', email: 'dana@northwind.com', title: 'Líder de Operaciones de Personal', role: 'admin', color: '#1f6feb' },
    { id: 'u_maya', name: 'Maya Levi', email: 'maya@northwind.com', title: 'Ingeniera de Software', role: 'learner', color: '#0e7490' },
    { id: 'u_jonah', name: 'Jonah Adler', email: 'jonah@northwind.com', title: 'Ejecutivo de Cuentas', role: 'learner', color: '#9333ea' },
    { id: 'u_priya', name: 'Priya Sharma', email: 'priya@northwind.com', title: 'Diseñadora de Producto', role: 'learner', color: '#c2410c' },
    { id: 'u_tom', name: 'Tom Becker', email: 'tom@northwind.com', title: 'Especialista de Soporte', role: 'learner', color: '#15803d' },
    { id: 'u_lena', name: 'Lena Ortiz', email: 'lena@northwind.com', title: 'Gerente de Marketing', role: 'learner', color: '#be123c' },
  ];
  for (const u of users) {
    await sql`INSERT INTO users (id, name, email, title, role, color) VALUES (${u.id}, ${u.name}, ${u.email}, ${u.title}, ${u.role}, ${u.color})`;
  }

  // Assignments
  const assignments: [string, string][] = [
    ['u_maya', modWelcomeId], ['u_maya', modPoliciesId], ['u_maya', modBenefitsId],
    ['u_jonah', modWelcomeId], ['u_jonah', modPoliciesId],
    ['u_priya', modWelcomeId], ['u_priya', modBenefitsId],
    ['u_tom', modWelcomeId],
    ['u_lena', modWelcomeId], ['u_lena', modPoliciesId], ['u_lena', modBenefitsId],
  ];
  for (const [userId, modId] of assignments) {
    await sql`INSERT INTO user_module_assignments (user_id, module_id) VALUES (${userId}, ${modId}) ON CONFLICT DO NOTHING`;
  }

  // Progress
  const progressItems: [string, string, string][] = [
    ['u_maya', modWelcomeId, 'les_about'], ['u_maya', modWelcomeId, 'les_values'],
    ['u_maya', modWelcomeId, 'tst_values_mc'], ['u_maya', modWelcomeId, 'les_tools'],
    ['u_maya', modWelcomeId, 'tst_setup_open'],
    ['u_jonah', modWelcomeId, 'les_about'], ['u_jonah', modWelcomeId, 'les_values'],
    ['u_jonah', modWelcomeId, 'tst_values_mc'],
    ['u_priya', modWelcomeId, 'les_about'], ['u_priya', modWelcomeId, 'les_values'],
    ['u_priya', modWelcomeId, 'tst_values_mc'], ['u_priya', modWelcomeId, 'les_tools'],
    ['u_tom', modWelcomeId, 'les_about'],
    ['u_lena', modWelcomeId, 'les_about'], ['u_lena', modWelcomeId, 'les_values'],
    ['u_lena', modWelcomeId, 'tst_values_mc'], ['u_lena', modWelcomeId, 'les_tools'],
    ['u_lena', modWelcomeId, 'tst_setup_open'], ['u_lena', modWelcomeId, 'tst_signed_policy'],
    ['u_lena', modPoliciesId, 'les_conduct'],
  ];
  for (const [userId, modId, itemId] of progressItems) {
    await sql`INSERT INTO learner_progress (user_id, module_id, item_id, completed_at) VALUES (${userId}, ${modId}, ${itemId}, to_timestamp(${(now - day * 3) / 1000})) ON CONFLICT DO NOTHING`;
  }

  // Test results
  await sql`INSERT INTO test_results (id, user_id, item_id, kind, submitted_at, mc_answers, mc_score_pct, mc_passed, mc_correct_count, mc_total) VALUES
    (${uid('r')}, 'u_maya', 'tst_values_mc', 'mc', to_timestamp(${(now - day * 2) / 1000}), '[1,1,2,1]', 100, true, 4, 4)`;
  await sql`INSERT INTO test_results (id, user_id, item_id, kind, submitted_at, answer_text, grade, feedback, graded_at) VALUES
    (${uid('r')}, 'u_maya', 'tst_setup_open', 'open', to_timestamp(${(now - day) / 1000}), 'Quiero lanzar mi primera funcionalidad en 90 días.', 9, 'Gran objetivo.', to_timestamp(${(now - day / 2) / 1000}))`;
  await sql`INSERT INTO test_results (id, user_id, item_id, kind, submitted_at, file_name, file_size, file_type, grade, feedback) VALUES
    (${uid('r')}, 'u_maya', 'tst_signed_policy', 'file', to_timestamp(${(now - 7200000) / 1000}), 'acuse.pdf', 184320, 'application/pdf', NULL, '')`;
  await sql`INSERT INTO test_results (id, user_id, item_id, kind, submitted_at, mc_answers, mc_score_pct, mc_passed, mc_correct_count, mc_total) VALUES
    (${uid('r')}, 'u_jonah', 'tst_values_mc', 'mc', to_timestamp(${(now - day * 2) / 1000}), '[1,0,2,0]', 50, false, 2, 4)`;
  await sql`INSERT INTO test_results (id, user_id, item_id, kind, submitted_at, mc_answers, mc_score_pct, mc_passed, mc_correct_count, mc_total) VALUES
    (${uid('r')}, 'u_priya', 'tst_values_mc', 'mc', to_timestamp(${(now - day * 2) / 1000}), '[1,1,2,1]', 100, true, 4, 4)`;
  await sql`INSERT INTO test_results (id, user_id, item_id, kind, submitted_at, answer_text, grade, feedback) VALUES
    (${uid('r')}, 'u_priya', 'tst_setup_open', 'open', to_timestamp(${(now - 3600000) / 1000}), 'Rediseñar el flujo de alta de transportistas.', NULL, '')`;
  await sql`INSERT INTO test_results (id, user_id, item_id, kind, submitted_at, mc_answers, mc_score_pct, mc_passed, mc_correct_count, mc_total) VALUES
    (${uid('r')}, 'u_lena', 'tst_values_mc', 'mc', to_timestamp(${(now - day * 2) / 1000}), '[1,1,2,1]', 100, true, 4, 4)`;
  await sql`INSERT INTO test_results (id, user_id, item_id, kind, submitted_at, answer_text, grade, feedback, graded_at) VALUES
    (${uid('r')}, 'u_lena', 'tst_setup_open', 'open', to_timestamp(${(now - day * 2) / 1000}), 'Lanzar una campaña de marketing de principio a fin.', 8, 'Me encanta.', to_timestamp(${(now - day) / 1000}))`;
  await sql`INSERT INTO test_results (id, user_id, item_id, kind, submitted_at, file_name, file_size, file_type, grade, feedback, graded_at, archived, archived_at) VALUES
    (${uid('r')}, 'u_lena', 'tst_signed_policy', 'file', to_timestamp(${(now - day * 2) / 1000}), 'acuse.pdf', 96000, 'application/pdf', 5, '¡Recibido!', to_timestamp(${(now - day) / 1000}), true, to_timestamp(${(now - day + 3600000) / 1000}))`;
}
