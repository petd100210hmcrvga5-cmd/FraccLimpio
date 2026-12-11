const DB = 'fracc_reportes_v2', USERS = 'fracc_usuarios_v2', SESSION = 'fracc_sesion_v2';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const categories = ['Conflictos vecinales', 'Seguridad y riesgos', 'Calles cerradas y vialidad', 'Infraestructura y mobiliario', 'Postes, cables y electricidad', 'Alumbrado público', 'Agua y drenaje', 'Servicios comunes', 'Limpieza y residuos', 'Áreas verdes y árboles', 'Animales', 'Ruido y convivencia', 'Otro tipo de problema'];
const icons = { 'Conflictos vecinales': '🗣️', 'Seguridad y riesgos': '🛡️', 'Calles cerradas y vialidad': '🚧', 'Infraestructura y mobiliario': '🧱', 'Postes, cables y electricidad': '⚡', 'Alumbrado público': '💡', 'Agua y drenaje': '💧', 'Servicios comunes': '🔧', 'Limpieza y residuos': '🗑️', 'Áreas verdes y árboles': '🌳', 'Animales': '🐾', 'Ruido y convivencia': '🔊', 'Otro tipo de problema': '📌' };

function get(key, def) {
    try {
        return JSON.parse(localStorage.getItem(key)) ?? def;
    }
    catch {
        return def;
    }
}

function save(key, val) {
    localStorage.setItem(key, JSON.stringify(val));
}

function reports() {
    return get(DB, []);
}

function current() {
    return get(SESSION, null);
}

function user() {
    let u = current();
    return u ? u.name : 'Invitado';
}

function id() {
    return 'FL-' + Date.now().toString().slice(-7);
}

function date(v) {
    return new Date(v).toLocaleString('es-MX', {
        dateStyle: 'medium',
        timeStyle: 'short'
    });
}

// Elimina reportes resueltos cuando ya pasaron cinco días.
function purgeExpiredReports() {
    const now = Date.now();
    const all = reports();

    const kept = all.filter(r => {
        if (r.status !== 'Resuelto' || !r.resolvedAt) {
            return true;
        }

        const resolvedTime = new Date(r.resolvedAt).getTime();

        return !Number.isFinite(resolvedTime) ||
            now - resolvedTime < 5 * 24 * 60 * 60 * 1000;
    });

    if (kept.length !== all.length) {
        save(DB, kept);
    }
}

// Abre el correo del vecino con un mensaje listo para enviar.
function sendResolutionEmail(report) {
    if (!report.authorEmail) return;

    const subject = encodeURIComponent(`Tu reporte ${report.id} fue resuelto`);

    const body = encodeURIComponent(
        `Hola ${report.author || 'vecino'},\n\n` +
        `Te informamos que tu reporte "${report.title}" (folio ${report.id}) fue marcado como resuelto.\n\n` +
        'Gracias por ayudar a mejorar nuestra comunidad.\nFraccLimpio'
    );

    location.href = `mailto:${report.authorEmail}?subject=${subject}&body=${body}`;
}

// Permite borrar un comentario propio o cualquier comentario desde administración.
function deleteComment(reportId, commentIndex) {
    const all = reports();
    const report = all.find(r => r.id === reportId);

    if (!report || !Array.isArray(report.comments)) return;

    const comment = report.comments[commentIndex];

    if (!comment) return;

    const email = current()?.email || '';
    const isAdmin = current()?.role === 'admin';
    const isOwner = comment.byEmail
        ? comment.byEmail === email
        : comment.by === user();

    if (!isAdmin && !isOwner) {
        alert('Solo puedes eliminar tus propios comentarios.');
        return;
    }

    if (!confirm('¿Quieres eliminar este comentario?')) return;

    report.comments.splice(commentIndex, 1);

    save(DB, all);
    initDetail();
}

// Permite eliminar un reporte propio o cualquier reporte desde administración.
function deleteReport(reportId) {
    const all = reports();
    const report = all.find(item => item.id === reportId);

    if (!report) {
        alert('No se encontró el reporte.');
        return;
    }

    const email = current()?.email || '';
    const isAdmin = current()?.role === 'admin';

    const isOwner = report.authorEmail
        ? report.authorEmail === email
        : report.author === user();

    if (!isAdmin && !isOwner) {
        alert('Solo puedes eliminar tus propios reportes.');
        return;
    }

    if (!confirm(`¿Seguro que deseas eliminar el reporte ${report.id}? Esta acción no se puede deshacer.`)) {
        return;
    }

    const remaining = all.filter(item => item.id !== reportId);

    save(DB, remaining);

    alert('El reporte fue eliminado correctamente.');

    if (current()?.role === 'admin') {
        initAdmin();
    } else {
        location.href = 'Pantalla5.html';
    }
}

function esc(s = '') {
    return String(s).replace(/[&<>"']/g, c => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[c]));
}

function requireLogin() {
    const session = current();

    if (!session) {
        location.href = 'index.html';
        return false;
    }

    const accounts = get(USERS, []);
    const account = accounts.find(item => item.email === session.email);

    if (!account || account.blocked) {
        const reason = account?.blockMessage || 'Tu cuenta ya no tiene acceso.';

        localStorage.removeItem(SESSION);

        alert(`Tu sesión fue cerrada. Motivo: ${reason}`);

        location.href = 'index.html';
        return false;
    }

    // Actualiza permisos y datos del usuario por si administración los modificó.
    save(SESSION, {
        name: account.name,
        email: account.email,
        role: account.role || 'vecino',
        house: account.house || ''
    });

    return true;
}

function layout(title, content, active = '') {
    let u = current();

    document.body.innerHTML = `
        <header class="navbar">
            <a class="brand" href="Pantalla3.html">
                <span>🍃</span>
                <b>FraccLimpio</b>
            </a>

            <nav class="nav">
                <a class="${active === 'home' ? 'active' : ''}" href="Pantalla3.html">Inicio</a>
                <a class="${active === 'new' ? 'active' : ''}" href="Pantalla11.html">Reportar</a>
                <a class="${active === 'map' ? 'active' : ''}" href="Pantalla4.html">Mapa</a>
                <a class="${active === 'mine' ? 'active' : ''}" href="Pantalla5.html">Mis reportes</a>
                <a class="${active === 'guide' ? 'active' : ''}" href="Pantalla9.html">Guía</a>
                ${u?.role === 'admin' ? '<a href="Pantalla10.html">Administración</a>' : ''}
            </nav>

            <div class="nav-user">
                <a href="Pantalla6.html">👤 ${esc(u?.name || 'Invitado')}</a>
                <a class="logout-link" href="Pantalla7.html">Salir</a>
            </div>
        </header>

        <main class="main">
            <div class="mobile-title">${title}</div>

            <div class="container">
                <div class="page-heading">
                    <div>
                        <span class="eyebrow">FRACCLIMPIO · COMUNIDAD</span>
                        <h1>${title}</h1>
                    </div>

                    <span class="user-chip">🏡 ${esc(u?.house || 'Mi comunidad')}</span>
                </div>

                ${content}
            </div>

            <footer class="footer">
                <b>🍃 FraccLimpio</b>
                <p>Una comunidad más atenta comienza con la participación de todos.</p>
                <span>© 2026 FraccLimpio · Proyecto comunitario</span>
            </footer>
        </main>
    `;
}

function status(s) {
    return `<span class="status ${esc(s)}">${esc(s)}</span>`;
}

function reportCard(r) {
    return `
        <article class="card report-item">
            <div>
                <span class="tag">${icons[r.category] || '📌'} ${esc(r.customCategory || r.category)}</span>
                <h3>${esc(r.title)}</h3>
                <p>${esc(r.location || 'Ubicación no especificada')} · ${date(r.created)}</p>
                <p class="small">Folio ${esc(r.id)}</p>
            </div>

            <div>
                ${status(r.status)}
                <a class="btn secondary" href="Pantalla12.html?id=${encodeURIComponent(r.id)}">Ver detalle</a>
            </div>
        </article>
    `;
}

function seed() {
    let us = get(USERS, []);

    if (!us.some(x => x.email === 'admin@fracclimpio.mx')) {
        us.push({
            name: 'Administración',
            email: 'admin@fracclimpio.mx',
            password: 'Admin123',
            house: '',
            role: 'admin'
        });

        save(USERS, us);
    }

    if (!localStorage.getItem(DB)) {
        save(DB, [
            {
                id: 'FL-1001001',
                title: 'Luminaria sin funcionar',
                category: 'Alumbrado',
                description: 'La lámpara de la esquina lleva varios días apagada.',
                location: 'Calle principal, esquina con Cedros',
                created: new Date(Date.now() - 86400000 * 2).toISOString(),
                status: 'Proceso',
                author: 'Ejemplo',
                photo: '',
                comments: []
            },
            {
                id: 'FL-1001002',
                title: 'Fuga de agua en banqueta',
                category: 'Agua y drenaje',
                description: 'Se observa salida constante de agua.',
                location: 'Calle 5, frente al parque',
                created: new Date(Date.now() - 86400000).toISOString(),
                status: 'Pendiente',
                author: 'Ejemplo',
                photo: '',
                comments: []
            },
            {
                id: 'FL-1001003',
                title: 'Bache en acceso',
                category: 'Infraestructura',
                description: 'Deterioro en la superficie de rodamiento.',
                location: 'Acceso norte',
                created: new Date(Date.now() - 86400000 * 5).toISOString(),
                status: 'Resuelto',
                author: 'Ejemplo',
                photo: '',
                comments: []
            }
        ]);
    }
}

function initLogin() {
    const form = $('#login');
    const emailInput = $('#email');
    const passwordInput = $('#password');

    if (!form || !emailInput || !passwordInput) {
        console.error('FraccLimpio: no se encontraron #login, #email o #password en index.html.');
        return;
    }

    // Evita que el navegador envíe el formulario y borre los campos sin validar.
    form.addEventListener('submit', event => {
        event.preventDefault();

        const email = emailInput.value.trim().toLowerCase();
        const pass = passwordInput.value;

        if (!email || !pass) {
            alert('Escribe tu correo y tu contraseña para iniciar sesión.');

            if (!email) emailInput.focus();
            else passwordInput.focus();

            return;
        }

        const accounts = get(USERS, []);

        const found = accounts.find(account =>
            String(account.email || '').trim().toLowerCase() === email &&
            account.password === pass
        );

        if (!found) {
            alert('Correo o contraseña incorrectos. Revisa ambos datos o crea una cuenta.');
            passwordInput.focus();
            return;
        }

        if (found.blocked) {
            alert('Tu cuenta está bloqueada por administración.\nMotivo: ' +
                (found.blockMessage || 'No se especificó un motivo.'));
            return;
        }

        save(SESSION, {
            name: found.name,
            email: found.email,
            role: found.role || 'vecino',
            house: found.house || ''
        });

        // Navega después de guardar la sesión.
        window.location.assign('Pantalla3.html');
    });
}function initRegister() {
    let f = $('#register');

    f?.addEventListener('submit', e => {
        e.preventDefault();

        let name = $('#name').value.trim();
        let email = $('#email').value.trim().toLowerCase();
        let pass = $('#password').value;
        let confirm = $('#confirm').value;

        if (pass.length < 6) {
            alert('La contraseña debe tener al menos 6 caracteres.');
            return;
        }

        if (pass !== confirm) {
            alert('Las contraseñas no coinciden.');
            return;
        }

        let us = get(USERS, []);

        if (us.some(x => x.email === email)) {
            alert('Ese correo ya está registrado.');
            return;
        }

        us.push({
            name,
            email,
            password: pass,
            house: $('#house').value.trim(),
            role: 'vecino'
        });

        save(USERS, us);

        save(SESSION, {
            name,
            email,
            role: 'vecino',
            house: $('#house').value.trim()
        });

        location.href = 'Pantalla3.html';
    });
}

function initHome() {
    if (!requireLogin()) return;

    let all = reports();

    layout('Inicio', `
        <section class="hero">
            <div class="hero-copy">
                <span class="hero-kicker">💜 TU COMUNIDAD, MÁS CONECTADA</span>

                <h2>¡Hagamos de nuestro fraccionamiento un mejor lugar!</h2>

                <p>
                    Reporta cualquier situación que afecte a tu comunidad:
                    desde una luminaria descompuesta hasta problemas de vialidad,
                    infraestructura o convivencia vecinal.
                </p>

                <a class="btn hero-btn" href="Pantalla11.html">＋ Crear un reporte</a>
            </div>

            <div class="hero-illustration">
                🏘️
                <span>🍃</span>
                <i>📍</i>
            </div>
        </section>

        <section class="grid stats">
            <article class="card stat stat-purple">
                <span class="stat-icon">📋</span>
                <div>
                    <span class="muted">Reportes en comunidad</span>
                    <strong>${all.length}</strong>
                </div>
            </article>

            <article class="card stat stat-orange">
                <span class="stat-icon">⏳</span>
                <div>
                    <span class="muted">Pendientes</span>
                    <strong>${all.filter(r => r.status === 'Pendiente').length}</strong>
                </div>
            </article>

            <article class="card stat stat-blue">
                <span class="stat-icon">🔄</span>
                <div>
                    <span class="muted">En proceso</span>
                    <strong>${all.filter(r => r.status === 'Proceso').length}</strong>
                </div>
            </article>

            <article class="card stat stat-green">
                <span class="stat-icon">✅</span>
                <div>
                    <span class="muted">Resueltos</span>
                    <strong>${all.filter(r => r.status === 'Resuelto').length}</strong>
                </div>
            </article>
        </section>

        <section class="intro-panel">
            <div>
                <span class="eyebrow">¿CÓMO FUNCIONA?</span>

                <h2>Un espacio para que tu voz se escuche.</h2>

                <p>
                    FraccLimpio ayuda a los vecinos a comunicar problemas,
                    compartir evidencias y consultar el seguimiento de cada reporte.
                    La plataforma organiza la información para que pueda ser revisada
                    por la administración o las personas responsables.
                </p>
            </div>

            <div class="intro-emoji">🤝</div>
        </section>

        <div class="section-title">
            <div>
                <span class="eyebrow">PARTICIPA</span>
                <h2>¿Qué puedes hacer en FraccLimpio?</h2>
            </div>
        </div>

        <section class="grid cards-3">
            <article class="card feature feature-purple">
                <span class="emoji">📝</span>
                <div>
                    <h3>Reportar problemas</h3>
                    <p>Describe lo que sucede, selecciona una categoría y agrega hasta tres fotografías.</p>
                    <a class="text-link" href="Pantalla11.html">Crear reporte →</a>
                </div>
            </article>

            <article class="card feature feature-green">
                <span class="emoji">📍</span>
                <div>
                    <h3>Ubicar incidencias</h3>
                    <p>Consulta los reportes que cuentan con ubicación registrada en el mapa comunitario.</p>
                    <a class="text-link" href="Pantalla4.html">Ver mapa →</a>
                </div>
            </article>

            <article class="card feature feature-blue">
                <span class="emoji">🔎</span>
                <div>
                    <h3>Dar seguimiento</h3>
                    <p>Revisa el estado, folio y comentarios de tus reportes para conocer sus avances.</p>
                    <a class="text-link" href="Pantalla5.html">Mis reportes →</a>
                </div>
            </article>
        </section>

        <div class="section-title">
            <div>
                <span class="eyebrow">ALGUNOS EJEMPLOS</span>
                <h2>¿Qué situaciones puedes reportar?</h2>
            </div>

            <a class="btn secondary" href="Pantalla9.html">Ver todas las categorías</a>
        </div>

        <section class="grid cards-3 category-preview">
            ${[
                ['🗣️', 'Conflictos vecinales', 'Problemas de convivencia o desacuerdos.'],
                ['⚡', 'Postes y electricidad', 'Postes dañados o cables en riesgo.'],
                ['🚧', 'Calles y vialidad', 'Calles cerradas u obstáculos.'],
                ['💡', 'Alumbrado público', 'Lámparas apagadas o dañadas.'],
                ['💧', 'Agua y drenaje', 'Fugas, coladeras o inundaciones.'],
                ['📌', 'Otro problema', 'También puedes reportar algo diferente.']
            ].map(x => `
                <article class="card category-card">
                    <span>${x[0]}</span>
                    <div>
                        <h3>${x[1]}</h3>
                        <p>${x[2]}</p>
                    </div>
                </article>
            `).join('')}
        </section>

        <div class="section-title">
            <h2>Reportes recientes de la comunidad</h2>
            <a href="Pantalla4.html" class="btn secondary">Ver mapa</a>
        </div>

        <section class="report-list">
            ${all.slice()
                .sort((a, b) => b.created.localeCompare(a.created))
                .slice(0, 4)
                .map(reportCard)
                .join('') ||
                '<div class="empty">Todavía no hay reportes. ¡Puedes crear el primero!</div>'}
        </section>

        <div class="notice safety-note">
            💡 <b>Recuerda:</b>
            describe hechos observables, respeta la privacidad de los demás
            y no te pongas en riesgo para obtener fotografías.
            FraccLimpio no sustituye a los servicios de emergencia;
            ante un peligro inmediato en México, llama al 911.
        </div>
    `, 'home');
}

function initNew() {
    if (!requireLogin()) return;

    layout('Crear un reporte', `
        <div class="notice">
            Describe un problema que afecte a tu colonia o fraccionamiento.
            Evita publicar datos personales de otras personas.
            Si existe un peligro inmediato, contacta a los servicios de emergencia correspondientes.
        </div>

        <form id="reportForm" class="card" style="margin-top:18px">
            <div class="form-grid">
                <div class="field full">
                    <label>¿Qué problema deseas reportar?</label>
                    <input id="title" maxlength="90" required
                        placeholder="Ej. Luminaria descompuesta en la esquina">
                </div>

                <div class="field full">
                    <label>Categoría del problema</label>

                    <div class="category-grid">
                        ${categories.map((c, i) => `
                            <label class="category-option">
                                <input type="radio" name="category" value="${c}" ${i === 0 ? 'required' : ''}>
                                <span>${icons[c]} ${c}</span>
                            </label>
                        `).join('')}
                    </div>
                </div>

                <div class="field full" id="customCategoryWrap" style="display:none">
                    <label for="customCategory">¿Qué otro problema deseas reportar?</label>
                    <input id="customCategory" maxlength="70"
                        placeholder="Ej. Daño a señal de tránsito, objeto sospechoso...">
                    <span class="help">Escribe un nombre breve para identificar el tipo de problema.</span>
                </div>

                <div class="field full">
                    <label for="description">Descripción del problema</label>
                    <textarea id="description" maxlength="1200" required
                        placeholder="Explica qué sucede, desde cuándo y si representa algún riesgo..."></textarea>
                    <span class="help">No incluyas nombres, teléfonos ni información privada de vecinos.</span>
                </div>

                <div class="field">
                    <label for="location">Ubicación</label>
                    <input id="location" required placeholder="Calle, número, referencia o zona">

                    <button type="button" class="secondary" id="geoBtn">
                        ◎ Usar mi ubicación actual
                    </button>

                    <span class="help" id="geoHelp">
                        La ubicación solo se consulta si presionas el botón.
                    </span>

                    <input type="hidden" id="lat">
                    <input type="hidden" id="lng">
                </div>

                <div class="field">
                    <label for="priority">Prioridad estimada</label>

                    <select id="priority">
                        <option>Normal</option>
                        <option>Alta</option>
                        <option>Urgente</option>
                    </select>

                    <span class="help">La prioridad no sustituye una llamada a emergencias.</span>
                </div>

                <div class="field full">
                    <label for="photo">Fotografías o evidencias (opcional)</label>
                    <input id="photo" type="file" accept="image/*" multiple>

                    <span class="help">
                        Puedes agregar hasta 3 imágenes de máximo 2 MB cada una.
                        Evita fotografiar rostros, placas o datos personales.
                    </span>

                    <div id="preview" class="grid"
                        style="grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:10px">
                    </div>
                </div>
            </div>

            <div class="actions">
                <button type="submit">Enviar reporte</button>
                <a class="btn secondary" href="Pantalla3.html">Cancelar</a>
            </div>
        </form>
    `, 'new');

    let photoData = [];

    $$('input[name="category"]').forEach(el => {
        el.addEventListener('change', () => {
            $('#customCategoryWrap').style.display =
                el.value === 'Otro tipo de problema' ? 'grid' : 'none';

            $('#customCategory').required =
                el.value === 'Otro tipo de problema';
        });
    });

    $('#geoBtn').addEventListener('click', () => {
        if (!navigator.geolocation) {
            $('#geoHelp').textContent = 'Tu navegador no permite obtener ubicación.';
            return;
        }

        $('#geoHelp').textContent = 'Solicitando permiso de ubicación...';

        navigator.geolocation.getCurrentPosition(pos => {
            $('#lat').value = pos.coords.latitude;
            $('#lng').value = pos.coords.longitude;

            $('#geoHelp').textContent = 'Ubicación agregada al reporte.';

            if (!$('#location').value.trim()) {
                $('#location').value = 'Ubicación compartida desde el dispositivo';
            }
        }, () => {
            $('#geoHelp').textContent =
                'No se pudo obtener la ubicación. Puedes escribir la dirección manualmente.';
        });
    });

    $('#photo').addEventListener('change', async (e) => {
        let picked = [...e.target.files];

        if (picked.length > 3) {
            alert('Puedes adjuntar hasta 3 imágenes.');
            e.target.value = '';
            return;
        }

        if (picked.some(f => f.size > 2 * 1024 * 1024)) {
            alert('Cada imagen debe pesar máximo 2 MB.');
            e.target.value = '';
            return;
        }

        photoData = await Promise.all(picked.map(f =>
            new Promise((resolve, reject) => {
                let rd = new FileReader();
                rd.onload = () => resolve(rd.result);
                rd.onerror = reject;
                rd.readAsDataURL(f);
            })
        ));

        $('#preview').innerHTML = photoData.map(src => `
            <img src="${src}" alt="Vista previa de evidencia"
                style="width:100%;height:105px;object-fit:cover;border-radius:9px">
        `).join('');
    });

    $('#reportForm').addEventListener('submit', e => {
        e.preventDefault();

        let cat = $('input[name="category"]:checked');

        if (!cat) {
            alert('Selecciona una categoría.');
            return;
        }

        if (cat.value === 'Otro tipo de problema' && !$('#customCategory').value.trim()) {
            alert('Describe el tipo de problema.');
            return;
        }

        let all = reports();

        let r = {
            id: id(),
            title: $('#title').value.trim(),
            category: cat.value,
            customCategory: cat.value === 'Otro tipo de problema'
                ? $('#customCategory').value.trim()
                : '',
            description: $('#description').value.trim(),
            location: $('#location').value.trim(),
            priority: $('#priority').value,
            lat: $('#lat').value ? Number($('#lat').value) : null,
            lng: $('#lng').value ? Number($('#lng').value) : null,
            created: new Date().toISOString(),
            status: 'Pendiente',
            author: user(),
            authorEmail: current()?.email || '',
            photos: photoData,
            photo: photoData[0] || '',
            comments: []
        };

        all.push(r);
        save(DB, all);

        alert('Reporte guardado. Tu folio es ' + r.id);

        location.href = 'Pantalla5.html';
    });
}function initMine() {
    if (!requireLogin()) return;

    let mine = reports().filter(r =>
        r.authorEmail
            ? r.authorEmail === current()?.email
            : r.author === user()
    );

    layout('Mis reportes', `
        <p class="muted">Consulta el avance de los reportes que has enviado.</p>

        <div class="filters">
            <input id="search" placeholder="Buscar por folio o problema">

            <select id="statusFilter">
                <option value="">Todos los estados</option>
                <option>Pendiente</option>
                <option>Proceso</option>
                <option>Resuelto</option>
                <option>Rechazado</option>
            </select>
        </div>

        <div id="mineList" class="report-list"></div>
    `, 'mine');

    function draw() {
        let q = $('#search').value.toLowerCase();
        let s = $('#statusFilter').value;

        let rows = mine.filter(r =>
            (!s || r.status === s) &&
            (`${r.title} ${r.id} ${r.category}`.toLowerCase().includes(q))
        );

        $('#mineList').innerHTML =
            rows.map(reportCard).join('') ||
            '<div class="card empty">No hay reportes que coincidan con tu búsqueda.</div>';
    }

    $('#search').addEventListener('input', draw);
    $('#statusFilter').addEventListener('change', draw);

    draw();
}

function initMap() {
    if (!requireLogin()) return;

    let all = reports();

    layout('Mapa comunitario', `
        <p class="muted">
            Consulta los reportes con ubicación registrada.
            Selecciona un marcador para abrir sus detalles.
        </p>

        <div id="map" class="map"></div>

        <div class="section-title">
            <h2>Reportes ubicados</h2>
        </div>

        <div class="report-list">
            ${all.map(reportCard).join('') ||
                '<div class="empty">No hay reportes todavía.</div>'}
        </div>
    `, 'map');

    if (!window.L) {
        $('#map').innerHTML =
            'No se pudo cargar el mapa. Revisa tu conexión a internet.';
        return;
    }

    let map = L.map('map').setView([19.673, -99.181], 14);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap'
    }).addTo(map);

    let points = all.filter(r => r.lat && r.lng);

    points.forEach(r => {
        L.marker([r.lat, r.lng])
            .addTo(map)
            .bindPopup(`
                <b>${esc(r.title)}</b><br>
                ${esc(r.location)}
                <br>
                <a href="Pantalla12.html?id=${r.id}">Ver detalle</a>
            `);
    });

    if (points.length) {
        map.fitBounds(
            points.map(r => [r.lat, r.lng]),
            { padding: [25, 25] }
        );
    } else {
        $('#map').insertAdjacentHTML(
            'afterend',
            '<p class="help">Aún no hay coordenadas asociadas. Los reportes muestran su dirección escrita.</p>'
        );
    }
}

function initDetail() {
    if (!requireLogin()) return;

    const rid = new URLSearchParams(location.search).get('id');
    const r = reports().find(x => x.id === rid);

    if (!r) {
        layout(
            'Detalle del reporte',
            '<div class="card empty">No se encontró el reporte. <a class="btn" href="Pantalla5.html">Volver</a></div>'
        );
        return;
    }

    const canManage = current()?.role === 'admin';

    const comments = (r.comments || []).map((c, index) => {
        const email = current()?.email || '';

        const own = c.byEmail
            ? c.byEmail === email
            : c.by === user();

        const canDelete = canManage || own;

        return `
            <div class="comment-item">
                <p>
                    <b>${esc(c.by)}</b>
                    <span class="muted small">${date(c.at)}</span><br>
                    ${esc(c.text)}
                </p>

                ${canDelete
                    ? `<button type="button" class="danger delete-comment" data-index="${index}">Eliminar</button>`
                    : ''}
            </div>
        `;
    }).join('') || '<p class="muted">Todavía no hay actualizaciones.</p>';

    layout('Detalle del reporte', `
        <article class="card">
            <div class="section-title">
                <span class="tag">
                    ${icons[r.category] || '📌'}
                    ${esc(r.customCategory || r.category)}
                </span>

                ${status(r.status)}
            </div>

            <h2>${esc(r.title)}</h2>

            <p class="muted">
                Folio ${esc(r.id)} · Enviado por ${esc(r.author)} · ${date(r.created)}
            </p>

            <p>${esc(r.description)}</p>

            <p><b>Ubicación:</b> ${esc(r.location)}</p>

            <p><b>Prioridad:</b> ${esc(r.priority || 'Normal')}</p>

            ${(r.photos && r.photos.length
                ? r.photos
                : (r.photo ? [r.photo] : [])
            ).map((src, i) => `
                <img class="detail-photo"
                    src="${src}"
                    alt="Evidencia ${i + 1} del reporte">
            `).join('')}

            ${canManage ? `
                <div class="field" style="margin-top:20px">
                    <label>Actualizar estado (administración)</label>

                    <select id="newStatus">
                        ${['Pendiente', 'Proceso', 'Resuelto', 'Rechazado']
                            .map(s => `
                                <option ${r.status === s ? 'selected' : ''}>${s}</option>
                            `).join('')}
                    </select>

                    <button id="updateStatus" type="button">Guardar estado</button>
                </div>
            ` : ''}
        </article>

        <section class="card" style="margin-top:18px">
            <h3>Seguimiento y comentarios</h3>

            <div id="comments">${comments}</div>

            <form id="commentForm" class="field">
                <label for="comment">Agregar comentario</label>

                <textarea id="comment" maxlength="500" required
                    placeholder="Escribe una actualización o comentario..."></textarea>

                <button type="submit">Publicar comentario</button>
            </form>
        </section>

        <div class="actions">
            <a class="btn secondary" href="Pantalla5.html">Volver a mis reportes</a>
            <a class="btn secondary" href="Pantalla4.html">Ver mapa</a>

            ${(canManage || (r.authorEmail
                ? r.authorEmail === current()?.email
                : r.author === user()
            ))
                ? '<button type="button" class="danger" id="deleteReportButton">Eliminar reporte</button>'
                : ''}
        </div>
    `);

    $('#deleteReportButton')?.addEventListener(
        'click',
        () => deleteReport(rid)
    );

    $('#commentForm').addEventListener('submit', e => {
        e.preventDefault();

        const all = reports();
        const report = all.find(x => x.id === rid);
        const textValue = $('#comment').value.trim();

        if (!report || !textValue) return;

        report.comments = report.comments || [];

        report.comments.push({
            by: user(),
            byEmail: current()?.email || '',
            text: textValue,
            at: new Date().toISOString()
        });

        save(DB, all);
        initDetail();
    });

    $$('.delete-comment').forEach(button => {
        button.addEventListener('click', () => {
            deleteComment(rid, Number(button.dataset.index));
        });
    });

    $('#updateStatus')?.addEventListener('click', () => {
        const all = reports();
        const report = all.find(x => x.id === rid);

        if (!report) return;

        const previousStatus = report.status;
        const nextStatus = $('#newStatus').value;

        report.status = nextStatus;

        if (nextStatus === 'Resuelto' && previousStatus !== 'Resuelto') {
            report.resolvedAt = new Date().toISOString();

            save(DB, all);

            alert(
                'El reporte fue marcado como resuelto. Se abrirá tu aplicación de correo para avisar al vecino.'
            );

            sendResolutionEmail(report);
            initDetail();
            return;
        }

        if (nextStatus !== 'Resuelto') {
            delete report.resolvedAt;
        }

        save(DB, all);
        initDetail();
    });
}

function initProfile() {
    if (!requireLogin()) return;

    let u = current();

    layout('Mi perfil', `
        <div class="card">
            <h2>${esc(u.name)}</h2>

            <p class="muted">
                Cuenta ${u.role === 'admin' ? 'administradora' : 'vecinal'}
            </p>

            <div class="form-grid">
                <div class="field">
                    <label>Correo</label>
                    <input value="${esc(u.email)}" disabled>
                </div>

                <div class="field">
                    <label>Número de casa</label>
                    <input value="${esc(u.house || 'No registrado')}" disabled>
                </div>
            </div>

            <div class="actions">
                <button id="editProfile">Editar nombre y casa</button>
            </div>
        </div>
    `);

    $('#editProfile').onclick = () => {
        let name = prompt('Nombre:', u.name);

        if (!name) return;

        let house = prompt('Número de casa:', u.house || '');

        let us = get(USERS, []);
        let idx = us.findIndex(x => x.email === u.email);

        if (idx >= 0) {
            us[idx].name = name;
            us[idx].house = house;
            save(USERS, us);
        }

        u.name = name;
        u.house = house;

        save(SESSION, u);

        initProfile();
    };
}

function initGuide() {
    if (!requireLogin()) return;

    let descriptions = {
        'Conflictos vecinales':
            'Discusiones, peleas o desacuerdos que afecten la convivencia. No intervengas ni te pongas en riesgo.',

        'Seguridad y riesgos':
            'Situaciones que puedan representar un peligro en calles o espacios compartidos. Ante peligro inmediato llama al 911.',

        'Calles cerradas y vialidad':
            'Calles bloqueadas, cierres, obstáculos, semáforos o señales dañadas.',

        'Infraestructura y mobiliario':
            'Banquetas, bardas, juegos, bancas y otros elementos deteriorados.',

        'Postes, cables y electricidad':
            'Postes inclinados o dañados, cables caídos o instalaciones expuestas. No los toques ni te acerques.',

        'Alumbrado público':
            'Lámparas apagadas, luminarias rotas o zonas sin iluminación.',

        'Agua y drenaje':
            'Fugas, coladeras tapadas, inundaciones o daños en tuberías.',

        'Servicios comunes':
            'Elevadores, portones, instalaciones o servicios compartidos que no funcionan.',

        'Limpieza y residuos':
            'Basura acumulada, tiraderos, escombros y residuos en espacios públicos.',

        'Áreas verdes y árboles':
            'Árboles caídos, ramas peligrosas, parques o jardines descuidados.',

        'Animales':
            'Animales extraviados, situaciones de riesgo o necesidades de atención animal.',

        'Ruido y convivencia':
            'Ruido persistente y situaciones que afecten la tranquilidad vecinal.',

        'Otro tipo de problema':
            'Cualquier situación que no esté incluida en las categorías anteriores. Especifica de qué se trata al crear el reporte.'
    };

    layout('¿Qué puedes reportar?', `
        <div class="card">
            <h2 style="margin-top:0">¿Qué es FraccLimpio?</h2>

            <p class="muted" style="line-height:1.7">
                Es una plataforma para registrar problemas o incidencias que suceden
                en colonias, calles y fraccionamientos. Su objetivo es que la comunidad
                tenga un medio organizado para comunicar lo que ocurre, compartir
                información útil y consultar el avance de cada reporte.
            </p>

            <h3>Tipos de reportes</h3>

            <p class="muted">
                Estas categorías son una guía. Si tu situación no aparece,
                utiliza “Otro tipo de problema”.
            </p>
        </div>

        <section class="grid cards-3" style="margin-top:18px">
            ${categories.map(c => `
                <article class="card">
                    <div style="font-size:30px">${icons[c]}</div>
                    <h3>${c}</h3>
                    <p class="muted">${descriptions[c]}</p>
                </article>
            `).join('')}
        </section>

        <div class="notice" style="margin-top:18px">
            <b>¿Cómo hacer un buen reporte?</b><br>
            1. Usa un título claro.
            2. Indica la ubicación con referencias.
            3. Describe hechos observables, sin insultos ni acusaciones personales.
            4. Adjunta imágenes solo si es seguro y respeta la privacidad de otras personas.
            5. Conserva tu folio para consultar el avance.<br><br>

            <b>Seguridad:</b>
            no confrontes a personas involucradas en conflictos,
            no te acerques a cables caídos ni a estructuras dañadas.
            Si hay peligro inmediato o una emergencia, aléjate y llama al 911 en México.
            La plataforma no sustituye a las autoridades ni garantiza atención oficial.
        </div>
    `, 'guide');
}

// Descarga un respaldo JSON de los reportes y perfiles vecinales.
function downloadJSONBackup() {
    const backup = {
        version: 1,
        exportedAt: new Date().toISOString(),

        usuarios: get(USERS, []).map(({
            name,
            email,
            house,
            role,
            blocked,
            blockMessage,
            blockedAt
        }) => ({
            name,
            email,
            house,
            role,
            blocked: Boolean(blocked),
            blockMessage: blockMessage || '',
            blockedAt: blockedAt || ''
        })),

        reportes: reports()
    };

    const blob = new Blob(
        [JSON.stringify(backup, null, 4)],
        { type: 'application/json' }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = 'FraccLimpio_respaldo.json';
    link.click();

    URL.revokeObjectURL(url);
}

// Importa reportes desde un respaldo JSON previamente descargado.
function importJSONBackup(file) {
    if (!file) return;

    const reader = new FileReader();

    reader.onload = () => {
        try {
            const backup = JSON.parse(reader.result);

            if (!backup || !Array.isArray(backup.reportes)) {
                throw new Error('El archivo no contiene una lista válida de reportes.');
            }

            const validReports = backup.reportes.every(report =>
                report &&
                typeof report.id === 'string' &&
                typeof report.title === 'string'
            );

            if (!validReports) {
                throw new Error('Uno o más reportes tienen datos incompletos.');
            }

            if (!confirm(
                `Se importarán ${backup.reportes.length} reportes. Esta acción reemplazará los reportes actuales de este navegador. ¿Continuar?`
            )) {
                return;
            }

            save(DB, backup.reportes);

            alert('Respaldo importado correctamente.');

            initAdmin();
        }
        catch (error) {
            alert(`No se pudo importar el archivo: ${error.message}`);
        }
    };

    reader.onerror = () => alert('No se pudo leer el archivo JSON.');

    reader.readAsText(file);
}

// Bloquea o desbloquea una cuenta y guarda el mensaje que verá el usuario.
function toggleAccountBlock(email) {
    const accounts = get(USERS, []);
    const account = accounts.find(item => item.email === email);

    if (!account) return;

    if (email === current()?.email) {
        alert('No puedes bloquear tu propia cuenta.');
        return;
    }

    if (account.blocked) {
        if (!confirm(`¿Desbloquear la cuenta de ${account.name}?`)) return;

        account.blocked = false;

        delete account.blockMessage;
        delete account.blockedAt;

        save(USERS, accounts);

        alert('La cuenta fue desbloqueada.');

        initAdmin();
        return;
    }

    const reason = prompt(
        `Escribe el mensaje que verá ${account.name} al intentar iniciar sesión:`
    );

    if (reason === null) return;

    if (!reason.trim()) {
        alert('Debes escribir un mensaje para bloquear la cuenta.');
        return;
    }

    account.blocked = true;
    account.blockMessage = reason.trim();
    account.blockedAt = new Date().toISOString();

    save(USERS, accounts);

    alert('La cuenta fue bloqueada.');

    initAdmin();
}

// Cambia el rol entre vecino y administrador.
function toggleAccountRole(email) {
    const accounts = get(USERS, []);
    const account = accounts.find(item => item.email === email);

    if (!account) return;

    if (account.role === 'admin') {
        const activeAdmins = accounts.filter(item =>
            item.role === 'admin' && !item.blocked
        ).length;

        if (!account.blocked && activeAdmins <= 1) {
            alert('No puedes quitar el permiso al único administrador activo.');
            return;
        }

        if (!confirm(`¿Quitar el permiso de administrador a ${account.name}?`)) {
            return;
        }

        account.role = 'vecino';
    } else {
        if (account.blocked) {
            alert('Primero debes desbloquear esta cuenta.');
            return;
        }

        if (!confirm(`¿Convertir la cuenta de ${account.name} en administrador?`)) {
            return;
        }

        account.role = 'admin';
    }

    save(USERS, accounts);

    alert('El tipo de cuenta fue actualizado.');

    initAdmin();
}

// Panel de administración y herramientas de respaldo.
function initAdmin() {
    if (!requireLogin()) return;

    if (current().role !== 'admin') {
        layout(
            'Acceso restringido',
            '<div class="card">Esta sección es solo para administración.</div>'
        );
        return;
    }

    const all = reports();

    layout('Administración', `
        <div class="notice">
            Panel de administración. Los datos de esta versión se guardan en el navegador actual.
        </div>

        <div class="grid stats">
            <article class="card stat">
                Total<strong>${all.length}</strong>
            </article>

            <article class="card stat">
                Pendientes<strong>${all.filter(x => x.status === 'Pendiente').length}</strong>
            </article>

            <article class="card stat">
                En proceso<strong>${all.filter(x => x.status === 'Proceso').length}</strong>
            </article>

            <article class="card stat">
                Resueltos<strong>${all.filter(x => x.status === 'Resuelto').length}</strong>
            </article>
        </div>

        <div class="card table-wrap">
            <table>
                <thead>
                    <tr>
                        <th>Folio</th>
                        <th>Problema</th>
                        <th>Categoría</th>
                        <th>Vecino</th>
                        <th>Estado</th>
                        <th>Acción</th>
                    </tr>
                </thead>

                <tbody>
                    ${all.map(report => `
                        <tr>
                            <td>${esc(report.id)}</td>
                            <td>${esc(report.title)}</td>
                            <td>${esc(report.category)}</td>
                            <td>${esc(report.author)}</td>
                            <td>${status(report.status)}</td>

                            <td>
                                <div class="actions">
                                    <a class="btn secondary"
                                        href="Pantalla12.html?id=${encodeURIComponent(report.id)}">
                                        Gestionar
                                    </a>

                                    <button type="button"
                                        class="danger delete-report-admin"
                                        data-report-id="${esc(report.id)}">
                                        Eliminar
                                    </button>
                                </div>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>

        <div class="card" style="margin-top:18px">
            <h3>Cuentas registradas</h3>

            <p class="muted">
                Consulta las cuentas, bloquea o desbloquea usuarios
                y asigna permisos de administrador.
            </p>

            <div class="table-wrap">
                <table>
                    <thead>
                        <tr>
                            <th>Nombre</th>
                            <th>Correo</th>
                            <th>Casa</th>
                            <th>Rol</th>
                            <th>Estado</th>
                            <th>Mensaje de bloqueo</th>
                            <th>Acciones</th>
                        </tr>
                    </thead>

                    <tbody>
                        ${get(USERS, []).map(account => `
                            <tr>
                                <td>${esc(account.name)}</td>
                                <td>${esc(account.email)}</td>
                                <td>${esc(account.house || '—')}</td>
                                <td>${account.role === 'admin' ? 'Administrador' : 'Vecino'}</td>

                                <td>
                                    ${account.blocked
                                        ? '<span class="status Rechazado">Bloqueada</span>'
                                        : '<span class="status Resuelto">Activa</span>'}
                                </td>

                                <td>${esc(account.blockMessage || '—')}</td>

                                <td>
                                    <div class="actions">
                                        <button type="button"
                                            class="${account.blocked ? 'secondary' : 'danger'} account-block"
                                            data-email="${esc(account.email)}">
                                            ${account.blocked ? 'Desbloquear' : 'Bloquear'}
                                        </button>

                                        <button type="button"
                                            class="secondary account-role"
                                            data-email="${esc(account.email)}">
                                            ${account.role === 'admin' ? 'Quitar admin' : 'Hacer administrador'}
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        `).join('') ||
                            '<tr><td colspan="7">Todavía no hay cuentas registradas.</td></tr>'}
                    </tbody>
                </table>
            </div>
        </div>

        <div class="card" style="margin-top:18px">
            <h3>Respaldo de información</h3>

            <p class="muted">
                Descarga tus reportes en formato JSON o restaura un respaldo anterior.
            </p>

            <div class="actions">
                <button type="button" id="exportJSON">
                    Descargar respaldo JSON
                </button>

                <button type="button" class="secondary" id="importJSONButton">
                    Importar respaldo JSON
                </button>

                <input type="file"
                    id="importJSONFile"
                    accept=".json,application/json"
                    hidden>

                <button type="button" class="danger" id="exportCSV">
                    Exportar reportes CSV
                </button>
            </div>
        </div>
    `);

    $$('.delete-report-admin').forEach(button => {
        button.addEventListener('click', () => {
            deleteReport(button.dataset.reportId);
        });
    });

    $$('.account-block').forEach(button => {
        button.addEventListener('click', () => {
            toggleAccountBlock(button.dataset.email);
        });
    });

    $$('.account-role').forEach(button => {
        button.addEventListener('click', () => {
            toggleAccountRole(button.dataset.email);
        });
    });

    $('#exportJSON').addEventListener('click', downloadJSONBackup);

    $('#importJSONButton').addEventListener('click', () => {
        $('#importJSONFile').click();
    });

    $('#importJSONFile').addEventListener('change', event => {
        importJSONBackup(event.target.files[0]);
        event.target.value = '';
    });

    $('#exportCSV').addEventListener('click', () => {
        const rows = [
            [
                'Folio',
                'Título',
                'Categoría',
                'Descripción',
                'Ubicación',
                'Fecha',
                'Estado',
                'Autor'
            ],

            ...all.map(report => [
                report.id,
                report.title,
                report.category,
                report.description,
                report.location,
                report.created,
                report.status,
                report.author
            ])
        ];

        const csv = rows.map(row =>
            row.map(value =>
                `"${String(value ?? '').replaceAll('"', '""')}"`
            ).join(',')
        ).join('\n');

        const blob = new Blob(
            ['\ufeff' + csv],
            { type: 'text/csv' }
        );

        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');

        link.href = url;
        link.download = 'reportes-vecinales.csv';
        link.click();

        URL.revokeObjectURL(url);
    });
}

function initLogout() {
    let u = current();

    document.body.innerHTML = `
        <main class="auth">
            <section class="auth-art">
                <h1>🏘️ FraccLimpio</h1>
                <p>Gracias por participar en el cuidado de tu comunidad.</p>
            </section>

            <section class="auth-form">
                <div class="card">
                    <h2>¿Cerrar sesión?</h2>

                    <p class="muted">
                        Sesión iniciada como ${esc(u?.name || 'usuario')}.
                    </p>

                    <div class="actions">
                        <button id="logout">Cerrar sesión</button>
                        <a class="btn secondary" href="Pantalla3.html">Regresar</a>
                    </div>
                </div>
            </section>
        </main>
    `;

    $('#logout').onclick = () => {
        localStorage.removeItem(SESSION);
        location.href = 'index.html';
    };
}

// Detectar qué página se está abriendo e iniciar su función.
document.addEventListener('DOMContentLoaded', () => {
    seed();
    purgeExpiredReports();

    let page = document.body.dataset.page;

    ({
        login: initLogin,
        register: initRegister,
        home: initHome,
        new: initNew,
        mine: initMine,
        map: initMap,
        detail: initDetail,
        profile: initProfile,
        guide: initGuide,
        admin: initAdmin,
        logout: initLogout
    }[page] || (() => {}))();
});