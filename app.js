// ===== חת"ת — לוגיקה =====
//
// calendar.js — לוח עברי וחישוב השיעור לכל יום.  data/ (נבנה ע"י scripts/build.py):
//   parashot.json   {parashot:[{name, b, a:[[פרק, פסוק] × 7]}], combined:{אינדקס: עליות של פרשות מחוברות}}
//   chumash-N.json  {name, ch:[[פסוק]], rashi:[[[דיבור]]]}   N = 0–4, נטען רק החומש הנדרש
//   rambam.json     {books:[{name, sefer}], epoch, d1, d3} — לוחות הלימוד.  rambam-N.json  [[הלכה]]
//   tehillim.json   [[פסוק]]      tanya.json {parts, units, sched}      hayomyom.json {"חודש-יום": טקסט}

const $ = id => document.getElementById(id);
const perekBody = $('perekBody');

const PARTS = [
    { k: 'chumash', name: 'חומש' },
    { k: 'tehillim', name: 'תהלים' },
    { k: 'tanya', name: 'תניא' },
    { k: 'hayomyom', name: 'היום יום' },
    { k: 'rambam3', name: 'רמב״ם · ג׳ פרקים' },
    { k: 'rambam1', name: 'רמב״ם · פרק אחד' },
];
const HITAT = 4;                           // ארבעת הראשונים הם החת״ת; הרמב״ם נספר בנפרד
const DAY_NAMES = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
const ALIYOT = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שביעי'];

const today = HEB.dateToJdn(new Date());
let day = today;                           // היום הפתוח (jdn)
let part = 0;                              // החלק הפתוח ב-PARTS
let view = HEB.fromJdn(today);             // החודש המוצג בלוח {y, m}
let PARASHOT = null, RAMBAM = null;

// =====================
// שמירה בדפדפן
// =====================
function load(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
function save(key, value) { try { localStorage.setItem(key, value); } catch (e) {} }

// סימוני "קראתי": {"שנה-חודש-יום": ["chumash", ...]}. תהלים שנקראו חלקית: "t97" לכל פרק שנקרא
const readKey = 'hitat_read';
let reads = {};
try { reads = JSON.parse(load(readKey)) || {}; } catch (e) {}
const dayKey = jdn => { const h = HEB.fromJdn(jdn); return `${h.y}-${h.m}-${h.d}`; };
const marks = jdn => reads[dayKey(jdn)] || [];
const doneParts = jdn => marks(jdn).filter(k => PARTS.some(x => x.k === k));
const hitatCount = jdn => PARTS.slice(0, HITAT).filter(x => marks(jdn).includes(x.k)).length;
const rambamDone = jdn => PARTS.slice(HITAT).some(x => marks(jdn).includes(x.k));
function saveMarks(jdn, list) {
    if (list.length) reads[dayKey(jdn)] = list;
    else delete reads[dayKey(jdn)];
    save(readKey, JSON.stringify(reads));
}

// פרקי התהלים של היום, ואילו מהם נקראו
function dayPsalms(jdn) {
    const [from, to] = tehillimForDay(jdn), all = [];
    for (let n = from; n <= to; n++) all.push(n);
    return all;
}
const readPsalms = jdn => dayPsalms(jdn).filter(n => marks(jdn).includes('tehillim') || marks(jdn).includes('t' + n));

// =====================
// טעינת נתונים — כל קובץ נטען פעם אחת, רק כשצריך אותו
// =====================
const files = {};
function data(name) {
    return files[name] ??= fetch(`data/${name}.json?v=1`)
        .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
        .catch(e => { delete files[name]; throw e; });
}

// =====================
// תיאור השיעור
// =====================
const dateText = jdn => { const h = HEB.fromJdn(jdn); return `${gershayim(toGematria(h.d))} ${HEB.monthName(h.y, h.m)}`; };
const gershayim = s => s.length > 1 ? s.slice(0, -1) + '״' + s.slice(-1) : s + '׳';
const weekday = jdn => HEB.dow(jdn) === 6 ? 'שבת קודש' : `יום ${DAY_NAMES[HEB.dow(jdn)]}`;
const parashaName = p => p.map(i => PARASHOT.parashot[i].name).join('־');
const aliyotText = s => s.from === s.to ? ALIYOT[s.from] : `${ALIYOT[s.from]}–${ALIYOT[s.to]}`;

function tehillimText([from, to, vFrom, vTo]) {
    if (vFrom) return `קיט, ${toGematria(vFrom)}–${vTo === 176 ? 'סוף' : toGematria(vTo)}`;
    return from === to ? toGematria(from) : `${toGematria(from)}–${toGematria(to)}`;
}

// שיעור רמב"ם: [ספר, מפרק, עד פרק, מהלכה?, עד הלכה?]
const RAMBAM_TRACKS = { rambam3: 'd3', rambam1: 'd1' };
function rambamRef([b, from, to, vFrom, vTo]) {
    const { name } = RAMBAM.books[b];
    if (b === 2 && from === 2) return 'סיום מניין המצוות';
    if (vFrom) return `${name} ${toGematria(vFrom)}–${toGematria(vTo)}`;
    return `${name} ${from === to ? toGematria(from) : `${toGematria(from)}–${toGematria(to)}`}`;
}

function partSummary(k) {
    if (k === 'chumash') return PARASHA.forDay(day).map(s => `${parashaName(s.p)} · ${aliyotText(s)}`).join('<br>');
    if (k === 'tehillim') {
        const n = readPsalms(day).length, total = dayPsalms(day).length;
        return tehillimText(tehillimForDay(day)) + (n && n < total ? ` · נקראו ${n}/${total}` : '');
    }
    if (k in RAMBAM_TRACKS) return rambamForDay(day, RAMBAM, RAMBAM_TRACKS[k]).map(r => rambamRef(r).replace(/^הלכות /, '')).join('<br>');
    return k === 'tanya' ? 'שיעור יומי' : dateText(day);
}

// =====================
// בניית הטקסט. כל פונקציה מחזירה {title, subtitle, html}
// =====================
// "ירושלִַם": לל' שתי תנועות, והגופן מצייר את החיריק על הקמץ. החיריק מוצג על רווח צר בין הל' למ"ם
const fixYerushalayim = v => v.replace(/(ל[\u05B7\u05B8][\u0591-\u05AF\u05BD]*)\u034F?([\u05B0\u05B4])([\u0591-\u05AF\u05BD]*)([םמ])/g,
    '<span class="lm">$1$3<span class="hiriq">\u00A0$2</span>$4</span>');

// רווח פרשה פתוחה באמצע פסוק — ירידת שורה; בסופו — רווח גדול לפני הפסוק הבא
function verseHtml(v, n, perek) {
    return `<p class="verse${v.endsWith('\n') ? ' petucha' : ''}"><span class="verse-num">${perek ? `פרק ${toGematria(perek)}, ` : ''}${toGematria(n)}</span>${fixYerushalayim(v.trimEnd()).replace(/\n/g, '<br>')}</p>`;
}
const heading = t => `<div class="unit-heading">${t}</div>`;

const BUILD = {
    async chumash(jdn) {
        const shiur = PARASHA.forDay(jdn);
        const html = await Promise.all(shiur.map(async s => {
            const first = PARASHOT.parashot[s.p[0]], next = PARASHOT.parashot[s.p[s.p.length - 1] + 1];
            const starts = s.p.length > 1 ? PARASHOT.combined[s.p[0]] : first.a;
            const book = await data(`chumash-${first.b}`);
            // הפסוק שאחרי סוף השיעור: העליה הבאה, הפרשה הבאה או סוף החומש
            const end = starts[s.to + 1] || (next && next.b === first.b ? next.a[0] : [book.ch.length + 1, 1]);
            let [c, v] = starts[s.from], out = '', fresh = true;
            while (c < end[0] || (c === end[0] && v < end[1])) {
                const aliyah = starts.findIndex(a => a[0] === c && a[1] === v);
                if (aliyah >= 0) out += heading(`${parashaName(s.p)} · ${ALIYOT[aliyah]}`);
                out += verseHtml(book.ch[c - 1][v - 1], v, fresh || v === 1 ? c : 0);
                const rashi = book.rashi[c - 1][v - 1];
                if (rashi.length) out += `<div class="rashi"><div class="rashi-label">רש״י</div>${rashi.map(r => `<p>${r}</p>`).join('')}</div>`;
                fresh = false;
                if (v < book.ch[c - 1].length) v++;
                else { c++; v = 1; }
            }
            return out;
        }));
        return {
            title: shiur.map(s => `פרשת ${parashaName(s.p)}`).join(' · '),
            subtitle: `חומש עם רש״י · ${shiur.map(aliyotText).join(' · ')}`,
            html: html.join(''),
        };
    },

    async tehillim(jdn) {
        const psalms = await data('tehillim'), range = tehillimForDay(jdn);
        const [from, to, vFrom = 1, vTo] = range;
        let html = '';
        for (let n = from; n <= to; n++) {
            html += heading(`פרק ${toGematria(n)}`) +
                psalms[n - 1].slice(vFrom - 1, vTo).map((v, i) => verseHtml(v, vFrom + i)).join('');
            // סימון לכל פרק; ביום של פרק אחד מספיק הכפתור שבסוף
            if (from !== to) html += `<div class="psalm-read"><button class="btn-psalm" data-psalm="${n}" onclick="togglePsalm(${n})"></button></div>`;
        }
        return { title: 'תהלים', subtitle: `${dateText(jdn)} · ${from === to ? 'פרק' : 'פרקים'} ${tehillimText(range)}`, html };
    },

    async tanya(jdn) {
        const tanya = await data('tanya'), { start, end } = tanyaForDay(jdn, tanya);
        let html = '', [u, p] = start, lastU = -1, title = '';
        while (u < tanya.units.length && !(end && u === end[0] && p >= end[1])) {
            const unit = tanya.units[u];
            if (p >= unit.p.length) { u++; p = 0; continue; }
            if (u !== lastU) {
                const label = `${tanya.parts[unit.part].name} · ${unit.t}`;
                html += heading(label + (p > 0 ? ' <span class="unit-cont">(המשך)</span>' : ''));
                title ||= label;
                lastU = u;
            }
            html += `<p>${unit.p[p]}</p>`;
            p++;
        }
        return { title: 'תניא', subtitle: `${dateText(jdn)} · ${title}`, html };
    },

    async hayomyom(jdn) {
        const days = await data('hayomyom'), keys = hayomYomKeys(jdn);
        const names = ['כ״ט חשון', 'א׳ כסלו'];       // ל' חשון: קוראים את שני הימים הסמוכים
        const html = keys.map((k, i) => (keys.length > 1 ? heading(names[i]) : '') +
            days[k].split('\n').filter(x => x.trim()).map(x => `<p>${x}</p>`).join('')).join('');
        return { title: 'היום יום', subtitle: dateText(jdn), html };
    },

    rambam3: jdn => buildRambam(jdn, 'd3', 'שלושה פרקים ליום'),
    rambam1: jdn => buildRambam(jdn, 'd1', 'פרק אחד ליום'),
};

async function buildRambam(jdn, track, label) {
    const shiur = rambamForDay(jdn, RAMBAM, track);
    const html = await Promise.all(shiur.map(async ([b, from, to, vFrom = 1, vTo]) => {
        const book = await data(`rambam-${b}`), { name } = RAMBAM.books[b];
        let out = '';
        for (let c = from; c <= to; c++) {
            out += heading(b === 2 && c === 2 ? 'סיום מניין המצוות' : b < 3 ? name : `${name} · פרק ${toGematria(c)}`) +
                book[c - 1].slice(vFrom - 1, vTo).map((h, i) => h &&
                    `<p class="halacha"><span class="verse-num">${toGematria(vFrom + i)}</span>${h}</p>`).join('');
        }
        return out;
    }));
    const sefarim = [...new Set(shiur.map(([b]) => RAMBAM.books[b].sefer))];
    return {
        title: 'רמב״ם', subtitle: `${label} · ${sefarim.join(' · ')}`,
        html: html.join('') + `<div class="text-credit">נוסח משנה תורה: תורת אמת (CC BY-NC) וויקיטקסט (CC BY-SA), באמצעות ספריא</div>`,
    };
}

// =====================
// תצוגת השיעור
// =====================
async function render() {
    const jdn = day, p = part;
    refresh();
    $('emptyState').style.display = 'none';
    $('chapterContent').style.display = 'none';
    $('loader').style.display = 'block';
    let res;
    try {
        if (!RAMBAM) [PARASHOT, RAMBAM] = await Promise.all([data('parashot'), data('rambam')]);
        if (jdn === day && p === part) refresh();
        res = await BUILD[PARTS[p].k](jdn);
    } catch (e) { res = null; }
    if (jdn !== day || p !== part) return;        // בינתיים נבחר שיעור אחר
    $('loader').style.display = 'none';
    if (!res) { $('emptyState').style.display = 'block'; return; }

    $('perekTitle').textContent = res.title;
    $('chapterSubtitle').textContent = res.subtitle;
    perekBody.className = 'body-' + PARTS[p].k;
    perekBody.innerHTML = res.html;
    $('btnRashi').hidden = PARTS[p].k !== 'chumash';
    const prev = PARTS[p - 1], next = PARTS[p + 1];
    $('btnPrev').style.visibility = prev ? '' : 'hidden';
    $('btnNext').style.visibility = next ? '' : 'hidden';
    if (prev) $('btnPrev').textContent = `${prev.name} ◀`;
    if (next) $('btnNext').textContent = `▶ ${next.name}`;
    $('chapterCounter').textContent = `${p + 1} / ${PARTS.length}`;

    updatePsalmButtons();

    const content = $('chapterContent');
    content.style.display = 'block';
    content.classList.remove('animate-in');
    void content.offsetWidth;
    content.classList.add('animate-in');
}

const scrollTo_ = id => $(id).scrollIntoView({ behavior: 'smooth', block: 'start' });

function openPart(p) {
    if (!PARTS[p]) return;
    part = p;
    render();
    scrollTo_('chapterCard');
}
const navigate = dir => openPart(part + dir);

// מעבר ליום אחר: נשארים באותו ספר
function setDay(jdn) {
    day = jdn;
    view = HEB.fromJdn(jdn);
    render();
}
function openDay(jdn) { setDay(jdn); scrollTo_('daySection'); }
const changeDay = dir => setDay(day + dir);
const openToday = () => openDay(today);

function refresh() {
    const h = HEB.fromJdn(day), done = doneParts(day), n = hitatCount(day);
    $('dayLabel').textContent = day === today ? '✦ השיעור של היום ✦' : '✦ השיעור ליום ✦';
    const d = HEB.jdnToDate(day);
    $('dayTitle').innerHTML = `${weekday(day)}<br>${dateText(day)} ${yearGematria(h.y)}<small>${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}</small>`;
    $('dayProgress').innerHTML = n === HITAT ? '<strong>סיימת את החת״ת של היום!</strong>'
        : n ? `נקראו <strong>${n}</strong> מתוך ${HITAT}` : 'חומש · תהלים · תניא · היום יום';
    $('dayProgressFill').style.width = (n / HITAT * 100) + '%';
    $('btnToday').hidden = day === today;

    $('partTabs').innerHTML = PARTS.map((x, i) => {
        const read = done.includes(x.k);
        return `<button class="part-tab${i >= HITAT ? ' wide' : ''}${i === part ? ' active' : ''}${read ? ' complete' : ''}" onclick="openPart(${i})">${read ? '✓ ' : ''}${x.name}<small>${RAMBAM ? partSummary(x.k) : '&nbsp;'}</small></button>`;
    }).join('');

    const read = done.includes(PARTS[part].k);
    $('btnMarkRead').className = 'btn-mark-read' + (read ? ' done' : '');
    $('markReadIcon').textContent = read ? '✓' : '☐';
    const wholeDay = PARTS[part].k === 'tehillim' && dayPsalms(day).length > 1;
    $('markReadText').textContent = read ? 'נקרא · לחץ לביטול' : wholeDay ? 'קראתי את כל פרקי היום' : 'קראתי';
    updatePsalmButtons();
    buildCalendar();
}

// =====================
// לוח חודשי
// =====================
function buildCalendar() {
    const { y, m } = view, first = HEB.toJdn(y, m, 1);
    $('monthTitle').textContent = `${HEB.monthName(y, m)} ${yearGematria(y)}`;
    let html = '<div></div>'.repeat(HEB.dow(first));
    for (let i = 0; i < HEB.monthDays(y, m); i++) {
        const jdn = first + i, n = hitatCount(jdn), d = HEB.jdnToDate(jdn);
        html += `<button class="month-day-card${jdn === today ? ' today-month' : ''}${jdn === day ? ' selected' : ''}${n === HITAT ? ' complete' : ''}" onclick="openDay(${jdn})">
            <div class="month-day-num">${toGematria(i + 1)}</div>
            <div class="month-day-range">${d.getDate()}.${d.getMonth() + 1}</div>
            <div class="month-done-progress${n ? ' has-progress' : ''}">${n === HITAT ? '✓' : `${n}/${HITAT}`}</div>
            <div class="month-done-progress${rambamDone(jdn) ? ' has-progress' : ''}">רמב״ם</div>
        </button>`;
    }
    $('monthlyGrid').innerHTML = html;
}
$('daysHeader').innerHTML = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'].map(x => `<div class="day-header-cell">${x}</div>`).join('');

function changeMonth(dir) {
    const first = HEB.toJdn(view.y, view.m, 1);
    view = HEB.fromJdn(dir > 0 ? first + HEB.monthDays(view.y, view.m) : first - 1);
    buildCalendar();
}

// =====================
// סימון "קראתי"
// =====================
function toggleRead() {
    const k = PARTS[part].k;
    if (k === 'tehillim') setPsalms(doneParts(day).includes(k) ? [] : dayPsalms(day));
    else saveMarks(day, marks(day).includes(k) ? marks(day).filter(x => x !== k) : [...marks(day), k]);
    refresh();
}

// כשכל פרקי היום נקראו, התהלים של היום מסומנים כהושלמו
function setPsalms(list) {
    const rest = marks(day).filter(x => x !== 'tehillim' && !/^t\d+$/.test(x));
    saveMarks(day, [...rest, ...(list.length === dayPsalms(day).length ? ['tehillim'] : list.map(n => 't' + n))]);
}
function togglePsalm(n) {
    const read = readPsalms(day);
    setPsalms(read.includes(n) ? read.filter(x => x !== n) : [...read, n]);
    refresh();
}
function updatePsalmButtons() {
    const read = readPsalms(day);
    perekBody.querySelectorAll('.btn-psalm').forEach(b => {
        const n = +b.dataset.psalm, done = read.includes(n);
        b.classList.toggle('done', done);
        b.textContent = done ? `✓ פרק ${toGematria(n)} נקרא` : `☐ קראתי פרק ${toGematria(n)}`;
    });
}

function clearMonthReads() {
    const { y, m } = view;
    if (!confirm(`למחוק את כל הסימונים של ${HEB.monthName(y, m)} ${yearGematria(y)}?`)) return;
    Object.keys(reads).filter(k => k.startsWith(`${y}-${m}-`)).forEach(k => delete reads[k]);
    save(readKey, JSON.stringify(reads));
    refresh();
}

// =====================
// רש"י
// =====================
function applyRashi() {
    const on = load('hitat_rashi') !== 'off';
    document.documentElement.classList.toggle('no-rashi', !on);
    $('btnRashi').classList.toggle('active', on);
    $('btnRashi').setAttribute('aria-pressed', on);
}
function toggleRashi() {
    save('hitat_rashi', load('hitat_rashi') === 'off' ? 'on' : 'off');
    applyRashi();
}
applyRashi();

// =====================
// מצב בהיר / כהה
// =====================
function applyTheme(theme) {
    const light = theme === 'light';
    if (light) document.documentElement.dataset.theme = 'light';
    else delete document.documentElement.dataset.theme;
    document.querySelector('meta[name="theme-color"]').content = light ? '#f9fafb' : '#0a1628';
    $('btnTheme').textContent = light ? '🌙' : '☀️';
    $('btnTheme').title = light ? 'מעבר למצב כהה' : 'מעבר למצב בהיר';
}
function toggleTheme() {
    const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    applyTheme(next);
    save('hitat_theme', next);
}
applyTheme(document.documentElement.dataset.theme);

// =====================
// גודל טקסט
// =====================
const TEXT_SCALES = [0.85, 1, 1.15, 1.3, 1.5, 1.75];
let textScaleIndex = parseInt(load('hitat_text_scale'), 10);
if (!TEXT_SCALES[textScaleIndex]) textScaleIndex = 1;

function applyTextScale() {
    document.documentElement.style.setProperty('--text-scale', TEXT_SCALES[textScaleIndex]);
    $('btnTextSmaller').disabled = textScaleIndex === 0;
    $('btnTextBigger').disabled = textScaleIndex === TEXT_SCALES.length - 1;
}
function changeTextScale(dir) {
    if (!TEXT_SCALES[textScaleIndex + dir]) return;
    textScaleIndex += dir;
    save('hitat_text_scale', String(textScaleIndex));
    applyTextScale();
}
applyTextScale();

// =====================
// ניווט ושיתוף
// =====================
function goHome() {
    window.scrollTo(0, 0);
    window.location.href = window.location.pathname;
}
document.querySelector('.logo').addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goHome(); }
});

// נשלח רק הקישור: לחלק הפתוח, ואם נבחר יום אחר — גם ליום
function shareToWhatsapp() {
    const link = `${window.location.origin}${window.location.pathname}?part=${PARTS[part].k}${day === today ? '' : `&date=${dayKey(day)}`}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(link)}`, '_blank');
}

// האפליקציה נשארה פתוחה מאתמול — עוברים לשיעור של היום
document.addEventListener('visibilitychange', () => {
    if (!document.hidden && HEB.dateToJdn(new Date()) !== today) goHome();
});

// פתיחה מקישור: ?part=tanya&date=5787-10-19 (שנה־חודש־יום עבריים)
(() => {
    const params = new URLSearchParams(window.location.search);
    const [y, m, d] = (params.get('date') || '').split('-').map(Number);
    const valid = y > 5000 && y < 7000 && HEB.monthOrder(y).includes(m) && d >= 1 && d <= HEB.monthDays(y, m);
    const start = valid ? HEB.toJdn(y, m, d) : today;
    const p = PARTS.findIndex(x => x.k === params.get('part'));
    // בכניסה לאפליקציה: הספר מהקישור, ואם אין — הראשון בחת״ת שעוד לא נקרא, ואחריו הרמב״ם
    const next = PARTS.findIndex((x, i) => i < HITAT && !doneParts(start).includes(x.k));
    part = p >= 0 ? p : next >= 0 ? next : rambamDone(start) ? 0 : HITAT;
    setDay(start);
    if (p >= 0) scrollTo_('chapterCard');
})();
