// ===== קריאה כללית — כל הספרים, בלי קשר לתאריך =====
//
// לכל ספר עץ בחירה: קבוצה = {name, groups} או {name, items}.  פריט (מה שנפתח לקריאה) = {key, label, name}
//   label = הכיתוב על הכפתור, name = השם המלא.  הסימונים נשמרים לפי ספר ומפתח, בנפרד מהשיעור היומי

const range = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1));

// מספר הפרקים בכל הלכות, מתוך לוח הפרק היומי שעובר על כל הספר
function rambamChapterCounts() {
    const counts = [];
    RAMBAM.d1.flat().forEach(([b, , to]) => { counts[b] = Math.max(counts[b] || 0, to); });
    return counts;
}

// פרק שאפשר לסמן בו כל הלכה או משנה בנפרד
const markableHtml = (chapter, unit) => `<p class="mark-hint">לחיצה על אות ${unit} מסמנת שקראת אותה</p>` + chapter.map((h, i) => h &&
    `<p class="halacha"><button class="btn-halacha" data-halacha="${i + 1}" onclick="toggleItemHalacha(${i + 1})">${toGematria(i + 1)}</button>${h}</p>`).join('');

const BOOKS = [
    {
        k: 'chumash', name: 'חומש', total: 54, unit: 'פרשות', wide: true,
        async tree() {
            return ['בראשית', 'שמות', 'ויקרא', 'במדבר', 'דברים'].map((name, b) => ({
                name, items: PARASHOT.parashot.flatMap((p, i) => p.b === b ? [{ key: String(i), label: p.name, name: `פרשת ${p.name}` }] : []),
            }));
        },
        async read({ key, name }) {
            const i = +key, html = await chumashHtml({ p: [i], from: 0, to: 6 });
            const jump = ALIYOT.map((a, n) => `<button class="picker-chip" onclick="jumpToAliyah(${n})">${a}</button>`).join('');
            return { title: name, subtitle: 'חומש עם רש״י', html: `<div class="aliyah-jump">${jump}</div>${html}` };
        },
    },
    {
        k: 'tehillim', name: 'תהלים', total: 150, unit: 'פרקים',
        async tree() { return [{ items: range(150, n => ({ key: String(n), label: toGematria(n), name: `תהלים פרק ${toGematria(n)}` })) }]; },
        async read({ key, label }) {
            return { title: `פרק ${label}`, subtitle: 'תהלים', html: psalmHtml((await data('tehillim'))[key - 1]) };
        },
    },
    {
        k: 'tanya', name: 'תניא', total: 122, unit: 'פרקים',
        async tree() {
            const { parts, units } = await data('tanya');
            const short = { la_title: 'שער הספר', la_approb: 'הסכמות', la_hakdama: 'הקדמה', sh_chinuch: 'חינוך קטן' };
            return parts.map((part, p) => ({
                name: part.name, items: units.filter(u => u.part === p).map(u =>
                    ({ key: u.k, label: short[u.k] || u.t.split(' ')[1], name: `${part.name} · ${u.t}`, wide: u.k in short })),
            }));
        },
        async read({ key }) {
            const { parts, units } = await data('tanya'), u = units.find(x => x.k === key);
            return { title: u.t, subtitle: `תניא · ${parts[u.part].name}`, html: u.p.map(x => `<p>${x}</p>`).join('') };
        },
    },
    {
        k: 'hayomyom', name: 'היום יום', total: 384, unit: 'ימים',
        async tree() {
            const days = await data('hayomyom');
            return [['1', 'תשרי'], ['2', 'חשון'], ['3', 'כסלו'], ['4', 'טבת'], ['5', 'שבט'], ['6', 'אדר (א׳)'], ['6b', 'אדר ב׳'],
                ['7', 'ניסן'], ['8', 'אייר'], ['9', 'סיון'], ['10', 'תמוז'], ['11', 'מנחם אב'], ['12', 'אלול']].map(([m, name]) => ({
                name, items: range(30, d => ({ key: `${m}-${d}`, label: toGematria(d), name: `${gershayim(toGematria(d))} ${name}` })).filter(x => days[x.key]),
            }));
        },
        async read({ key, name }) {
            return { title: 'היום יום', subtitle: name, html: paragraphs((await data('hayomyom'))[key]) };
        },
    },
    {
        k: 'rambam', name: 'רמב״ם', unit: 'פרקים',
        get total() { return RAMBAM ? rambamChapterCounts().reduce((a, b) => a + b) : 0; },
        async tree() {
            const counts = rambamChapterCounts(), out = [];
            RAMBAM.books.forEach(({ name, sefer }, b) => {
                if (out.at(-1)?.name !== sefer) out.push({ name: sefer, groups: [] });
                out.at(-1).groups.push({
                    name: name.replace(/^הלכות /, ''),
                    items: range(counts[b], c => {
                        const label = chapterLabel(`${b}.${c}`);
                        return b < 3 ? { key: `${b}.${c}`, label, name: label, wide: true }
                            : { key: `${b}.${c}`, label: toGematria(c), name: `${name} ${label}` };
                    }),
                });
            });
            return out;
        },
        async read({ key }) {
            const [b, c] = key.split('.').map(Number), { name, sefer } = RAMBAM.books[b];
            const chapter = (await data(`rambam-${b}`))[c - 1];
            return {
                title: b < 3 ? chapterLabel(key) : `${name} ${chapterLabel(key)}`, subtitle: `רמב״ם · ${sefer}`,
                html: markableHtml(chapter, 'ההלכה'),
            };
        },
    },
    {
        k: 'avot', name: 'פרקי אבות', total: 6, unit: 'פרקים', wide: true,
        async tree() { return [{ items: range(6, n => ({ key: String(n), label: `פרק ${toGematria(n)}`, name: `פרקי אבות פרק ${toGematria(n)}` })) }]; },
        async read({ key, label }) {
            const chapter = (await data('avot'))[key - 1];
            return {
                title: label, subtitle: `פרקי אבות${key === '6' ? ' · קניין תורה' : ''}`,
                html: markableHtml(chapter, 'המשנה'),
            };
        },
    },
];

let book = 0;                              // הספר הנבחר ב-BOOKS
let item = null;                           // הפריט הפתוח
const paths = BOOKS.map(() => []);         // הקבוצה שנבחרה בכל רמה, לכל ספר
const trees = [];                          // עצי הבחירה, אחרי טעינה
const lists = [];                          // כל הפריטים של הספר ברצף: {...פריט, path}

// =====================
// שמירה בדפדפן
// =====================
const generalReadKey = 'chitat_general_read';     // {tehillim: ["1", "20"], ...}
const lastItemKey = 'chitat_general_last';        // "tehillim:20"
let generalReads = {};
try { generalReads = JSON.parse(load(generalReadKey)) || {}; } catch (e) {}
const readItems = b => generalReads[BOOKS[b].k] || [];
// הלכות (ברמב"ם) ומשניות (באבות) בודדות, רק בפרקים שעוד לא הושלמו. rambam_halachot: {"17.1": [1, 3], ...}
const halachotKey = b => `${BOOKS[b].k}_halachot`;
const partHalachot = (b, key) => generalReads[halachotKey(b)]?.[key] || [];
function setHalachot(b, key, list) {
    const all = { ...generalReads[halachotKey(b)] };
    if (list.length) all[key] = list; else delete all[key];
    if (Object.keys(all).length) generalReads[halachotKey(b)] = all; else delete generalReads[halachotKey(b)];
}

async function loadTree(b) {
    await loadSchedules();
    if (trees[b]) return;
    const tree = await BOOKS[b].tree(), list = [];
    (function walk(groups, path) {
        groups.forEach((g, i) => g.items ? g.items.forEach(x => list.push({ ...x, path: [...path, i] })) : walk(g.groups, [...path, i]));
    })(tree, []);
    lists[b] = list;
    trees[b] = tree;
}

// =====================
// מעבר בין השיעור היומי לקריאה הכללית
// =====================
function switchMode(next) {
    // התאריך התחלף בזמן הקריאה הכללית — השיעור היומי נפתח מחדש על היום
    if (next === 'daily' && mode !== 'daily' && HEB.dateToJdn(new Date()) !== today) return goHome();
    if (next === mode) return;
    mode = next;
    const general = mode === 'general';
    $('tabDaily').classList.toggle('active', !general);
    $('tabGeneral').classList.toggle('active', general);
    $('generalSection').hidden = !general;
    $('daySection').hidden = general;
    $('calendarSection').hidden = general;
    $('chapterCard').hidden = general && !item;
    if (!general) return render();
    $('btnToday').hidden = false;
    if (item) return openItem(item.book, item.key, true, item.auto);
    else enterBook(book);
}

// =====================
// בחירת ספר ופרק
// =====================
async function selectBook(b) {
    book = b;
    drawGeneral();
    try { await loadTree(b); } catch (e) {
        if (book === b) $('picker').innerHTML = '<p class="general-progress">שגיאה בטעינת הספר. <button class="picker-chip" onclick="enterBook(book)">נסה שנית</button></p>';
        return;
    }
    if (book === b) drawGeneral();
}

// כניסה לספר פותחת מיד את הפרק הראשון שלו, בלי לגלול אל הטקסט
async function enterBook(b) {
    if (item && item.book === b && book === b) return;
    await selectBook(b);
    if (mode === 'general' && book === b && lists[b]) openItem(b, lists[b][0].key, true, true);
}

// לחיצה על ספר בתפריט: נכנסים אליו וגוללים לרשימת הפרקים שלו
async function pickBook(b) {
    await enterBook(b);
    if (mode === 'general' && book === b) scrollTo_('picker');
}

function selectGroup(level, i) {
    paths[book] = [...paths[book].slice(0, level), i];
    drawPicker();
    // הקובץ של הקבוצה שנבחרה יורד כבר עכשיו, לפני שבוחרים פרק
    const first = lists[book].find(x => paths[book].every((n, l) => x.path[l] === n)).key;
    if (BOOKS[book].k === 'rambam') prefetch([`rambam-${first.split('.')[0]}`]);
    if (BOOKS[book].k === 'chumash') prefetch([`chumash-${PARASHOT.parashot[first].b}`]);
    // ברמב"ם: ספר → גלילה להלכות שבו, הלכות → גלילה לפרקים. בשאר הספרים הפרקים כבר מתחת לכפתור
    const sub = $('picker').querySelector('.picker-sub');
    if (!sub) return;
    const target = level ? sub.querySelector('.picker-subtitle') || sub.querySelector('.general-grid') : sub;
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

const groupItems = g => g.items || g.groups.flatMap(groupItems);

function drawGeneral(keepResume) {
    $('bookTabs').innerHTML = BOOKS.map((x, i) => {
        const n = readItems(i).length;
        return `<button class="part-tab${i === book ? ' active' : ''}${x.total && n === x.total ? ' complete' : ''}" onclick="pickBook(${i})">${x.name}<small>${n ? `${n}/${x.total || ''}` : x.total ? `${x.total} ${x.unit}` : '&nbsp;'}</small></button>`;
    }).join('');
    const { total, unit } = BOOKS[book], n = readItems(book).length;
    $('bookProgress').innerHTML = !total ? '&nbsp;' : n === total ? '<strong>סיימת את כל הספר!</strong>' : `נקראו <strong>${n}</strong> מתוך ${total} ${unit}`;
    $('bookProgressFill').style.width = (total ? n / total * 100 : 0) + '%';
    drawPicker();
    if (!keepResume) drawResume();
}

function drawPicker() {
    if (!trees[book]) { $('picker').innerHTML = '<p class="general-progress">טוען...</p>'; return; }
    const read = new Set(readItems(book));
    let groups = trees[book], html = '', level = 0, group;
    for (;;) {
        const i = Math.min(paths[book][level] || 0, groups.length - 1);
        if (groups.length > 1) {
            html += '<div class="picker-level">' + groups.map((g, j) =>
                `<button class="picker-chip${j === i ? ' active' : ''}${groupItems(g).every(x => read.has(x.key)) ? ' complete' : ''}" onclick="selectGroup(${level}, ${j})">${g.name}</button>`).join('') + '</div>';
        }
        group = groups[i];
        if (group.items) break;
        // תת־קטגוריות (הלכות בתוך ספר ברמב"ם) — במסגרת נפרדת, עם שם הקטגוריה הראשית
        html += `<div class="picker-sub"><div class="picker-title">✦ ${group.name} ✦</div>`;
        groups = group.groups;
        level++;
    }
    if (level && group.items[0].label !== group.name) html += `<div class="picker-subtitle">${group.name}</div>`;
    html += `<div class="general-grid${BOOKS[book].wide || group.items.every(x => x.wide) ? ' names' : ''}">` + group.items.map(x =>
        `<button class="general-chapter-btn${x.wide && !group.items.every(y => y.wide) ? ' wide' : ''}${read.has(x.key) ? ' done' : partHalachot(book, x.key).length ? ' partial' : ''}${item && item.key === x.key && item.book === book ? ' reading' : ''}" title="${x.name}" onclick="openItem(book, '${x.key}')">${x.label}</button>`).join('') + '</div>' + '</div>'.repeat(level);
    $('picker').innerHTML = html;
}

// =====================
// קריאה
// =====================
// auto = נפתח לבד בכניסה לספר, ולכן לא דורס את "המשך קריאה"
async function openItem(b, key, noScroll, auto) {
    book = b;
    $('chapterCard').hidden = false;
    showLoader();
    const token = item = { book: b, key, auto };
    let res = null, found;
    try {
        await loadTree(b);
        found = lists[b].find(x => x.key === key);
        if (found && item === token) {
            Object.assign(token, found);
            paths[b] = found.path;
            if (!auto) saveLast();
            drawGeneral();
            if (!noScroll) scrollTo_('chapterCard');
        }
        res = found ? await BOOKS[b].read(found) : null;
    } catch (e) {}
    if (mode !== 'general' || item !== token) return;        // בינתיים נבחר פרק אחר
    const i = found ? lists[b].indexOf(found) : -1, n = found ? lists[b].length : 0;
    const part = PARTS.find(x => x.k === BOOKS[b].k) || { k: BOOKS[b].k };
    if (showReading(res, part, i > 0 && 'הקודם ◀', i < n - 1 && '▶ הבא', `${i + 1} / ${n}`)) {
        showItemMarks();
    }
}

// כפתור "קראתי" של הפרק, וברמב"ם ובאבות גם סימון על כל הלכה או משנה
function showItemMarks() {
    const { book: b, key } = item, done = readItems(b).includes(key), buttons = perekBody.querySelectorAll('.btn-halacha');
    const part = partHalachot(b, key);
    showMarkButton(done, !buttons.length ? 'קראתי' : 'קראתי את כל הפרק' + (part.length ? ` · ${part.length}/${buttons.length}` : ''));
    buttons.forEach(x => {
        const read = done || part.includes(+x.dataset.halacha);
        x.classList.toggle('done', read);
        x.setAttribute('aria-pressed', read);
    });
}

function toggleItemHalacha(v) {
    const { book: b, key } = item, k = BOOKS[b].k, chapters = readItems(b).filter(x => x !== key);
    const all = [...perekBody.querySelectorAll('.btn-halacha')].map(x => +x.dataset.halacha);
    const before = readItems(b).includes(key) ? all : partHalachot(b, key);
    const read = all.filter(x => before.includes(x) !== (x === v));      // המצב אחרי הלחיצה
    const full = read.length === all.length;
    generalReads[k] = full ? [...chapters, key] : chapters;
    setHalachot(b, key, full ? [] : read);
    save(generalReadKey, JSON.stringify(generalReads));
    saveLast();
    showItemMarks();
    drawGeneral(true);       // בלי להעלים את "המשך קריאה", כדי שהטקסט לא יזוז מתחת לאצבע
}

function saveLast() {
    item.auto = false;
    save(lastItemKey, `${BOOKS[item.book].k}:${item.key}`);
}

function stepItem(dir) {
    const next = lists[item.book][lists[item.book].findIndex(x => x.key === item.key) + dir];
    if (next) openItem(item.book, next.key);
}

function toggleItem() {
    const { book: b, key } = item, read = readItems(b);
    generalReads[BOOKS[b].k] = read.includes(key) ? read.filter(x => x !== key) : [...read, key];
    setHalachot(b, key, []);
    save(generalReadKey, JSON.stringify(generalReads));
    saveLast();
    showItemMarks();
    drawGeneral();
}

function clearBook() {
    if (!confirm(`למחוק את כל הסימונים של ${BOOKS[book].name} בקריאה הכללית?`)) return;
    delete generalReads[BOOKS[book].k];
    delete generalReads[halachotKey(book)];
    save(generalReadKey, JSON.stringify(generalReads));
    if (item) showItemMarks();
    drawGeneral();
}

function jumpToAliyah(n) {
    perekBody.querySelectorAll('.unit-heading')[n].scrollIntoView({ behavior: 'smooth', block: 'start' });
}

const retry = () => mode === 'general' ? openItem(item.book, item.key, true) : render();

// "תהלים:20" → {b, key}
function parseItem(text) {
    const [k, key] = (text || '').split(':'), b = BOOKS.findIndex(x => x.k === k);
    return b >= 0 && /^[\w.-]+$/.test(key || '') ? { b, key } : null;
}

// "המשך קריאה" — מוצג כל עוד לא נבחר פרק מאז הכניסה
async function drawResume() {
    const last = parseItem(load(lastItemKey)), btn = $('btnResume');
    btn.hidden = true;
    const chosen = () => item && !item.auto;
    if (chosen() || !last) return;
    try { await loadTree(last.b); } catch (e) { return; }
    const found = lists[last.b].find(x => x.key === last.key);
    if (chosen() || !found) return;
    btn.textContent = `📖 המשך קריאה: ${BOOKS[last.b].k === 'hayomyom' ? 'היום יום · ' : ''}${found.name}`;
    btn.hidden = false;
}
function resumeReading() {
    const last = parseItem(load(lastItemKey));
    if (last) openItem(last.b, last.key);
}

// =====================
// קישור ישיר: ?read=tehillim:20
// =====================
function generalLink() {
    const base = window.location.origin + window.location.pathname;
    return item ? `${base}?read=${BOOKS[item.book].k}:${item.key}` : base;
}
(async () => {
    const start = parseItem(new URLSearchParams(window.location.search).get('read'));
    if (!start) return;
    try { await loadTree(start.b); } catch (e) { return; }
    if (mode !== 'daily' || !lists[start.b].some(x => x.key === start.key)) return;
    item = { book: start.b, key: start.key };
    book = start.b;
    await switchMode('general');           // הגלילה רק אחרי שהרשימה והטקסט במקומם
    scrollTo_('chapterCard');
})();
