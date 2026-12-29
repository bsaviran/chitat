// ===== לוח עברי, פרשת השבוע ושיעורי חת"ת (חישוב מקומי) =====
// מספור חודשים: 1=ניסן … 7=תשרי … 12=אדר (אדר א' במעוברת), 13=אדר ב'
// ימים מיוצגים כמספר יום יוליאני (jdn)

function toGematria(num) {
    const letters = {1:'א',2:'ב',3:'ג',4:'ד',5:'ה',6:'ו',7:'ז',8:'ח',9:'ט',10:'י',20:'כ',30:'ל',40:'מ',50:'נ',60:'ס',70:'ע',80:'פ',90:'צ'};
    if (num <= 10) return letters[num];
    if (num < 100) {
        const tens = Math.floor(num / 10) * 10, units = num % 10;
        return (letters[tens] + (units ? letters[units] : '')).replace('יה', 'טו').replace('יו', 'טז');
    }
    const rest = num % 100;
    return ['', 'ק', 'ר', 'ש', 'ת'][Math.floor(num / 100)] + (rest ? toGematria(rest) : '');   // עד 499
}

const HEB = (() => {
    const isLeap = y => ((7 * y) + 1) % 19 < 7;
    function elapsed(y) {
        const me = 235 * Math.floor((y - 1) / 19) + 12 * ((y - 1) % 19) + Math.floor((7 * ((y - 1) % 19) + 1) / 19);
        const pe = 204 + 793 * (me % 1080);
        const he = 5 + 12 * me + 793 * Math.floor(me / 1080) + Math.floor(pe / 1080);
        const d = 1 + 29 * me + Math.floor(he / 24), p = 1080 * (he % 24) + (pe % 1080);
        let ad = d;
        if (p >= 19440 || (d % 7 === 2 && p >= 9924 && !isLeap(y)) || (d % 7 === 1 && p >= 16789 && isLeap(y - 1))) ad = d + 1;
        if (ad % 7 === 0 || ad % 7 === 3 || ad % 7 === 5) return ad + 1;
        return ad;
    }
    const yearStart = y => elapsed(y) + 347997;
    function monthDays(y, m) {
        if ([2, 4, 6, 10, 13].includes(m)) return 29;
        if (m === 12 && !isLeap(y)) return 29;
        if (m === 8 && (elapsed(y + 1) - elapsed(y)) % 10 !== 5) return 29;
        if (m === 9 && (elapsed(y + 1) - elapsed(y)) % 10 === 3) return 29;
        return 30;
    }
    // סדר החודשים בשנה: תשרי (7) … סוף, ואז ניסן (1) … אלול (6)
    function monthOrder(y) {
        const o = [];
        for (let i = 7; i <= (isLeap(y) ? 13 : 12); i++) o.push(i);
        for (let i = 1; i <= 6; i++) o.push(i);
        return o;
    }
    function dateToJdn(date) {
        const gY = date.getFullYear(), gM = date.getMonth() + 1, gD = date.getDate();
        const a = Math.floor((14 - gM) / 12), yr = gY + 4800 - a, mo = gM + 12 * a - 3;
        return gD + Math.floor((153 * mo + 2) / 5) + 365 * yr + Math.floor(yr / 4) - Math.floor(yr / 100) + Math.floor(yr / 400) - 32045;
    }
    function jdnToDate(jdn) {
        const base = new Date(2000, 0, 1);               // jdn 2451545
        return new Date(base.getFullYear(), 0, 1 + jdn - 2451545);
    }
    function fromJdn(jdn) {
        let y = Math.floor((jdn - 347997) * 98496 / 35975351) + 1;
        if (yearStart(y + 1) <= jdn) y++;
        if (yearStart(y) > jdn) y--;
        let rest = jdn - yearStart(y) + 1;
        for (const m of monthOrder(y)) {
            const md = monthDays(y, m);
            if (rest <= md) return { y, m, d: rest };
            rest -= md;
        }
    }
    function toJdn(y, m, d) {
        let jdn = yearStart(y) + d - 1;
        for (const x of monthOrder(y)) {
            if (x === m) return jdn;
            jdn += monthDays(y, x);
        }
    }
    function monthName(y, m) {
        const names = {1:'ניסן',2:'אייר',3:'סיון',4:'תמוז',5:'מנחם אב',6:'אלול',7:'תשרי',8:'חשון',9:'כסלו',10:'טבת',11:'שבט',12:'אדר',13:'אדר ב׳'};
        return m === 12 && isLeap(y) ? 'אדר א׳' : names[m];
    }
    const dow = jdn => (jdn + 1) % 7;                    // 0 = ראשון … 6 = שבת
    return { isLeap, monthDays, monthOrder, dateToJdn, jdnToDate, fromJdn, toJdn, monthName, dow };
})();

// שנה בגימטריה, למשל 5787 → תשפ״ז
function yearGematria(y) {
    let n = y % 1000, s = '';
    while (n >= 400) { s += 'ת'; n -= 400; }
    if (n >= 300) { s += 'ש'; n -= 300; }
    if (n >= 200) { s += 'ר'; n -= 200; }
    if (n >= 100) { s += 'ק'; n -= 100; }
    if (n) s += toGematria(n);
    return s.length > 1 ? s.slice(0, -1) + '״' + s.slice(-1) : s + '׳';
}

// =====================
// פרשת השבוע — לפי מנהג ארץ ישראל
// =====================
const HAAZINU = 52, VZOT_HABERACHA = 53;
const PARASHA = (() => {
    // שבת שבה קוראים קריאת חג ולא את פרשת השבוע
    function isHoliday(jdn) {
        const { m, d } = HEB.fromJdn(jdn);
        return (m === 7 && (d <= 2 || d === 10 || (d >= 15 && d <= 22))) || (m === 1 && d >= 15 && d <= 21) || (m === 3 && d === 6);
    }
    const cache = {};
    // כל שבתות המחזור שמתחיל בשבת בראשית של שנת y: [{jdn, p:[אינדקס פרשה, ...]}]
    function cycle(y) {
        if (cache[y]) return cache[y];
        const start = HEB.toJdn(y, 7, 22), end = HEB.toJdn(y + 1, 7, 22);
        const shabbatot = [];
        for (let s = start + 1; s < end; s++) if (HEB.dow(s) === 6 && !isHoliday(s)) shabbatot.push(s);
        const out = [];
        let next = 0;
        // חלוקת הפרשות עד last על פני השבתות שעד until; אם חסרות שבתות — מחברים לפי סדר העדיפות
        function fill(until, last, pairs) {
            const own = shabbatot.filter(s => s <= until && !out.some(o => o.jdn === s));
            const joined = new Set(pairs.slice(0, Math.max(0, last - next + 1 - own.length)));
            own.forEach(s => {
                const p = joined.has(next) ? [next, next + 1] : [next];
                out.push({ jdn: s, p });
                next += p.length;
            });
        }
        const leap = HEB.isLeap(y), rosh = HEB.toJdn(y + 1, 7, 1);
        const beforePesach = HEB.toJdn(y, 1, 14);
        fill(beforePesach, leap ? shabbatot.filter(s => s <= beforePesach).length - 1 : 24, [21]);   // ויקהל־פקודי
        fill(HEB.toJdn(y, 5, 9), 43, leap ? [41] : [26, 28, 41, 31]);                                 // דברים — השבת שלפני ט' באב
        const afterRosh = shabbatot.filter(s => s > rosh).length;
        fill(rosh - 1, afterRosh === 1 ? 51 : 50, [50]);                                              // נצבים — לפני ראש השנה
        fill(end, HAAZINU, []);
        return cache[y] = out;
    }
    // שיעור החומש ליום: [{p:[פרשות], from, to}] — from/to = עליות (0–6)
    function forDay(jdn) {
        const { y, m, d } = HEB.fromJdn(jdn), day = HEB.dow(jdn);
        if (m === 7 && d <= 22) {
            const cyc = cycle(y - 1);
            if (jdn > cyc[cyc.length - 1].jdn) {
                if (d < 22) return [{ p: [VZOT_HABERACHA], from: day, to: day }];
                // שמחת תורה: מסיימים את וזאת הברכה, ומתחילים בראשית עד העליה של היום
                const out = [{ p: [VZOT_HABERACHA], from: day, to: 6 }];
                if (day !== 6) out.push({ p: [0], from: 0, to: day });
                return out;
            }
            return [{ p: cyc.find(s => s.jdn >= jdn).p, from: day, to: day }];
        }
        return [{ p: cycle(y).find(s => s.jdn >= jdn).p, from: day, to: day }];
    }
    return { cycle, forDay };
})();

// =====================
// תהלים — החלוקה החודשית. [מפרק, עד פרק, מפסוק?, עד פסוק?]
// =====================
const TEHILLIM_DAYS = [[1,9],[10,17],[18,22],[23,28],[29,34],[35,38],[39,43],[44,48],[49,54],[55,59],[60,65],[66,68],[69,71],[72,76],[77,78],
    [79,82],[83,87],[88,89],[90,96],[97,103],[104,105],[106,107],[108,112],[113,118],[119,119,1,96],[119,119,97,176],[120,134],[135,139],[140,144],[145,150]];
function tehillimForDay(jdn) {
    const { y, m, d } = HEB.fromJdn(jdn);
    // בחודש חסר אומרים ביום כ"ט גם את השיעור של יום ל'
    if (d === 29 && HEB.monthDays(y, m) === 29) return [140, 150];
    return TEHILLIM_DAYS[d - 1];
}

// =====================
// תניא — מחזור י"ט כסלו עד י"ח כסלו. sched: תחילת השיעור לכל יום
// =====================
function tanyaForDay(jdn, tanya) {
    const h = HEB.fromJdn(jdn), n = HEB.fromJdn(jdn + 1);
    // סוג המחזור (פשוטה / מעוברת) נקבע לפי השנה שבה הוא התחיל
    const idx = HEB.monthOrder(h.y).indexOf(h.m);        // תשרי=0, חשון=1, כסלו=2
    const started = idx > 2 || (idx === 2 && h.d >= 19);
    const sched = tanya.sched[HEB.isLeap(started ? h.y : h.y - 1) ? 'm' : 'p'];
    const start = sched[`${h.m}-${h.d}`];
    // השיעור האחרון במחזור (י"ח כסלו) — עד סוף הספר
    return { start, end: h.m === 9 && h.d === 18 ? null : sched[`${n.m}-${n.d}`] };
}

// =====================
// רמב"ם — שני מסלולים מחזוריים שמתחילים יחד: ג' פרקים (339 יום) ופרק אחד (1,017 יום)
// =====================
function rambamForDay(jdn, rambam, track) {
    const days = rambam[track], n = days.length;
    return days[(((jdn - rambam.epoch) % n) + n) % n];
}

// =====================
// היום יום — מפתח חודש־יום: תשרי=1 … אדר=6, אדר ב'=6b, ניסן=7 … אלול=12
// =====================
function hayomYomKeys(jdn) {
    const { m, d } = HEB.fromJdn(jdn);
    if (m === 8 && d === 30) return ['2-29', '3-1'];     // ל' חשון אינו בספר
    return [`${m === 13 ? '6b' : m >= 7 ? m - 6 : m + 6}-${d}`];
}

if (typeof module !== 'undefined') module.exports = { HEB, PARASHA, toGematria, yearGematria, tehillimForDay, tanyaForDay, rambamForDay, hayomYomKeys };
