/* ============================================================
 * FAKE DATA EDITOR - aurora-coffee.space (v4 - +bank_name)
 * - Fake số dư / thống kê / bank_name (/api/member/index)
 * - Fake lịch sử rút tiền (/api/withdraw/index) - MỚI NHẤT LÊN ĐẦU
 * - Chỉnh số TK (tự mask), thời gian, số tiền, ngân hàng
 * - Double-click để mở menu
 * - "Ap dung ngay" patch DOM/state không cần reload
 * ============================================================ */
(function () {
    'use strict';

    // ===== CONFIG =====
    const TARGET_WITHDRAW = '/api/withdraw/index';
    const TARGET_MEMBER   = '/api/member/index';
    const STORE_W = '__fwh';
    const STORE_M = '__fmh';

    // ===== HELPERS =====
    const pad = n => String(n).padStart(2, '0');
    const nowStr = () => {
        const d = new Date();
        return `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}-${pad(d.getMonth()+1)}-${d.getFullYear()}`;
    };
    const maskCard = num => {
        const s = String(num || '').replace(/\s+/g, '');
        if (s.length <= 4) return s;
        return '*'.repeat(Math.max(0, s.length - 4)) + s.slice(-4);
    };
    const parseTime = str => {
        try {
            const m = String(str).match(/^(\d{1,2}):(\d{2})\s+(\d{1,2})-(\d{1,2})-(\d{4})$/);
            if (!m) return new Date();
            return new Date(+m[5], +m[4]-1, +m[3], +m[1], +m[2]);
        } catch { return new Date(); }
    };
    const num = v => Number(v) || 0;
    const sortByNewest = arr => arr.slice().sort((a, b) => (b.id || 0) - (a.id || 0));

    // ===== STATE =====
    let H;
    try { H = JSON.parse(localStorage.getItem(STORE_W) || '[]'); } catch { H = []; }
    if (!Array.isArray(H) || !H.length) {
        H = [{
            id: 1, order_sn: "W" + Date.now(),
            money: 500000, amount: 500000, fee: 35000, net_amount: 465000,
            bank_name: "TPBank",
            card_user: "NGUYEN BAO THIEN NHAN",
            card_number: "*******8888", card_number_raw: "86282788888",
            status: 1, status_text: "Thành công",
            note: "fake",
            create_time: nowStr(), update_time: nowStr()
        }];
    }
    H.forEach(r => {
        if (!r.card_number_raw) r.card_number_raw = String(r.card_number || '').replace(/\*/g, '') || '86282788888';
        if (!r.bank_name) r.bank_name = "TPBank";
    });
    H = sortByNewest(H);
    window.__H = H;

    let M;
    try { M = JSON.parse(localStorage.getItem(STORE_M) || 'null'); } catch { M = null; }
    if (!M || typeof M !== 'object') {
        M = {
            phone: "0777873060",
            money: 11696, frozen_money: 0,
            ticket: 0, coin: 0, vip: 0,
            spread: "9B328M",
            all_withdraw: 25000, all_pay: 120000, all_revenue: 8696,
            reach_status: 1, reach_time: 0,
            bank_name: "TPBank",
            card_user: "NGUYEN BAO THIEN NHAN",
            card_number: "29264411", card_number_raw: "29264411",
            bank_id: 5, extend: null,
            money_old: 11696
        };
    }
    if (!M.card_number_raw) M.card_number_raw = String(M.card_number || '').replace(/\*/g, '') || '';
    if (!M.bank_name) M.bank_name = "TPBank";
    window.__M = M;

    const saveW = () => { try { localStorage.setItem(STORE_W, JSON.stringify(window.__H)); } catch {} };
    const saveM = () => { try { localStorage.setItem(STORE_M, JSON.stringify(window.__M)); } catch {} };

    // ===== FAKE RESPONSE =====
    const fakeWithdraw = j => {
        if (j && j.data) {
            j.data.withdraw = sortByNewest(JSON.parse(JSON.stringify(window.__H)));
        }
        return j;
    };
    const fakeMember = j => {
        if (j && j.data && j.data.userinfo) {
            const u = j.data.userinfo, F = window.__M;
            if (!F.money_old) F.money_old = u.money;
            ['money','frozen_money','ticket','coin','vip','all_withdraw','all_pay','all_revenue','reach_status','reach_time']
                .forEach(k => { if (k in F) u[k] = F[k]; });
            if (F.card_number) u.card_number = F.card_number;
            if (F.card_user)   u.card_user   = F.card_user;
            if (F.bank_name)   u.bank_name   = F.bank_name;
        }
        return j;
    };

    // ===== HOOK FETCH =====
    const origFetch = window.fetch;
    window.fetch = async function (...args) {
        const url = typeof args[0] === 'string' ? args[0] : (args[0]?.url || '');
        const res = await origFetch.apply(this, args);
        try {
            if (url.includes(TARGET_WITHDRAW)) {
                return new Response(JSON.stringify(fakeWithdraw(await res.clone().json())), {
                    status: res.status, headers: { 'Content-Type': 'application/json' }
                });
            }
            if (url.includes(TARGET_MEMBER)) {
                return new Response(JSON.stringify(fakeMember(await res.clone().json())), {
                    status: res.status, headers: { 'Content-Type': 'application/json' }
                });
            }
        } catch {}
        return res;
    };

    // ===== HOOK XHR =====
    const OrigXHR = window.XMLHttpRequest;
    function FakeXHR() {
        const xhr = new OrigXHR();
        const _open = xhr.open;
        let url = '';
        xhr.open = function (m, u, ...r) { url = u; return _open.call(xhr, m, u, ...r); };
        xhr.addEventListener('readystatechange', () => {
            if (xhr.readyState !== 4) return;
            try {
                let j = JSON.parse(xhr.responseText);
                if (url.includes(TARGET_WITHDRAW)) j = fakeWithdraw(j);
                else if (url.includes(TARGET_MEMBER)) j = fakeMember(j);
                else return;
                const t = JSON.stringify(j);
                Object.defineProperty(xhr, 'responseText', { value: t, configurable: true });
                Object.defineProperty(xhr, 'response', {
                    value: xhr.responseType === 'json' ? j : t, configurable: true
                });
            } catch {}
        });
        return xhr;
    }
    FakeXHR.prototype = OrigXHR.prototype;
    window.XMLHttpRequest = FakeXHR;

    // ===== APPLY NOW =====
    function applyNow() {
        const Md = window.__M;
        let patched = 0;
        try {
            const rootEl = document.querySelector('#app');
            const vm = rootEl && rootEl.__vue__;
            if (vm) {
                const keys = ['money','frozen_money','all_withdraw','all_pay','all_revenue','ticket','coin','vip','bank_name'];
                const patch = (obj, depth = 0) => {
                    if (!obj || typeof obj !== 'object' || depth > 6) return;
                    for (const k of Object.keys(obj)) {
                        if (keys.includes(k)) {
                            try { vm.$set(obj, k, Md[k]); patched++; } catch {}
                        } else if (typeof obj[k] === 'object' && obj[k] !== null) {
                            patch(obj[k], depth + 1);
                        }
                    }
                };
                if (vm.$data) patch(vm.$data);
                if (vm.$store && vm.$store.state) patch(vm.$store.state);
                vm.$forceUpdate();
            }
        } catch (e) { console.warn('Vue2 patch fail:', e); }
        try {
            const hook = window.__VUE_DEVTOOLS_GLOBAL_HOOK__;
            const pinia = hook && hook.apps && hook.apps[0] && hook.apps[0].app && hook.apps[0].app._context && hook.apps[0].app._context.provides && hook.apps[0].app._context.provides.pinia;
            if (pinia && pinia.state && pinia.state.value) {
                const keys = ['money','frozen_money','all_withdraw','all_pay','all_revenue','ticket','coin','vip','bank_name'];
                const patch = (obj, depth = 0) => {
                    if (!obj || typeof obj !== 'object' || depth > 6) return;
                    for (const k of Object.keys(obj)) {
                        if (keys.includes(k)) {
                            try { obj[k] = Md[k]; patched++; } catch {}
                        } else if (typeof obj[k] === 'object' && obj[k] !== null) {
                            patch(obj[k], depth + 1);
                        }
                    }
                };
                patch(pinia.state.value);
            }
        } catch (e) { console.warn('Pinia patch fail:', e); }
        try {
            const oldNum = Number(Md.money_old) || 0;
            const newNum = Number(Md.money) || 0;
            const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
            let n;
            const candidates = [];
            while ((n = walker.nextNode())) {
                const t = n.nodeValue.trim();
                const clean = t.replace(/[,\s.]/g, '');
                if (/^\d+$/.test(clean)) {
                    const v = Number(clean);
                    if (v === oldNum || v === newNum) candidates.push(n);
                }
            }
            candidates.forEach(node => {
                node.nodeValue = node.nodeValue.replace(
                    /(\d{1,3}(?:[,\s.]\d{3})+|\d+)/g,
                    m => {
                        const clean = m.replace(/[,\s.]/g, '');
                        if (Number(clean) === oldNum) return newNum.toLocaleString('en-US');
                        return m;
                    }
                );
            });
            console.log('[PATCH] DOM replaced:', candidates.length);
        } catch (e) { console.warn('DOM patch fail:', e); }
        alert('Đã áp dụng.\nState fields patched: ' + patched + '\nNếu UI chưa đổi → bấm "Luu & Reload".');
    }

    // ===== UI =====
    const CSS_INPUT = 'padding:5px;background:#111;color:#fff;border:1px solid #444;border-radius:3px;font-family:Arial,sans-serif;font-size:13px;width:100%;box-sizing:border-box;';
    const CSS_LABEL = 'font-size:11px;color:#aaa;';
    const CSS_BOX   = 'background:#2a2a2a;padding:8px;border-radius:5px;margin-bottom:8px;display:grid;grid-template-columns:1fr 1fr;gap:5px;';
    const CSS_BTN   = 'padding:5px;background:#dc2626;color:#fff;border:0;border-radius:3px;cursor:pointer;font-family:Arial,sans-serif;';
    const CSS_FIELD = 'display:flex;flex-direction:column;gap:2px;';

    function fieldRow(label, value, key, type = 'number', extra = '') {
        return `<div style="${CSS_FIELD}${extra}">
            <span style="${CSS_LABEL}">${label}</span>
            <input data-t="member" data-f="${key}" type="${type}" value="${value}" style="${CSS_INPUT}">
        </div>`;
    }

    function buildMemberSection() {
        const m = window.__M;
        return `<h4 style="margin:12px 0 6px;color:#60a5fa;font-family:Arial,sans-serif;">SO DU / THONG KE</h4>
        <div style="${CSS_BOX}">
            ${fieldRow('So du (money)', m.money, 'money')}
            ${fieldRow('Dong bang (frozen_money)', m.frozen_money, 'frozen_money')}
            ${fieldRow('Ticket', m.ticket, 'ticket')}
            ${fieldRow('Coin', m.coin, 'coin')}
            ${fieldRow('VIP', m.vip, 'vip')}
            ${fieldRow('Tong rut (all_withdraw)', m.all_withdraw, 'all_withdraw')}
            ${fieldRow('Tong nap (all_pay)', m.all_pay, 'all_pay')}
            ${fieldRow('Tong thu nhap (all_revenue)', m.all_revenue, 'all_revenue')}
            ${fieldRow('reach_status', m.reach_status, 'reach_status')}
            ${fieldRow('reach_time', m.reach_time, 'reach_time')}
        </div>
        <div style="${CSS_BOX}">
            <div style="grid-column:1/-1;display:flex;flex-direction:column;gap:2px;">
                <span style="${CSS_LABEL}">So tai khoan (nhap so that, tu an)</span>
                <input data-t="member" data-f="card_number_raw" type="text" value="${m.card_number_raw || ''}" style="${CSS_INPUT}">
                <span style="font-size:11px;color:#6cf;">Hien thi: <b id="__m_card_preview">${maskCard(m.card_number_raw)}</b></span>
            </div>
            <div style="grid-column:1/-1;display:flex;flex-direction:column;gap:2px;">
                <span style="${CSS_LABEL}">Chu tai khoan (card_user)</span>
                <input data-t="member" data-f="card_user" type="text" value="${m.card_user || ''}" style="${CSS_INPUT}">
            </div>
            <div style="grid-column:1/-1;display:flex;flex-direction:column;gap:2px;">
                <span style="${CSS_LABEL}">Ngan hang (bank_name)</span>
                <input data-t="member" data-f="bank_name" type="text" value="${m.bank_name || 'TPBank'}" style="${CSS_INPUT}">
            </div>
        </div>`;
    }

    function buildWithdrawList() {
        const sorted = sortByNewest(window.__H);
        let html = `<h4 style="margin:12px 0 6px;color:#4ade80;font-family:Arial,sans-serif;">LICH SU RUT TIEN (moi nhat tren dau)</h4>`;
        sorted.forEach(r => {
            const realIdx = window.__H.findIndex(x => x.id === r.id);
            html += `<div style="${CSS_BOX}">
                <input data-t="w" data-i="${realIdx}" data-f="money" type="number" value="${r.money}" placeholder="Tien" style="${CSS_INPUT}">
                <input data-t="w" data-i="${realIdx}" data-f="fee" type="number" value="${r.fee}" placeholder="Phi" style="${CSS_INPUT}">
                <input data-t="w" data-i="${realIdx}" data-f="net_amount" type="number" value="${r.net_amount}" placeholder="Thuc nhan" style="${CSS_INPUT}">
                <input data-t="w" data-i="${realIdx}" data-f="status" type="number" value="${r.status}" placeholder="Status" style="${CSS_INPUT}">
                <div style="grid-column:1/-1;display:flex;flex-direction:column;gap:2px;">
                    <span style="${CSS_LABEL}">So TK (nhap so that, tu an)</span>
                    <input data-t="w" data-i="${realIdx}" data-f="card_number_raw" type="text" value="${r.card_number_raw || ''}" style="${CSS_INPUT}">
                    <span style="font-size:11px;color:#6cf;">Hien thi: <b>${maskCard(r.card_number_raw)}</b></span>
                </div>
                <div style="grid-column:1/-1;display:flex;flex-direction:column;gap:2px;">
                    <span style="${CSS_LABEL}">Ngan hang (bank_name)</span>
                    <input data-t="w" data-i="${realIdx}" data-f="bank_name" type="text" value="${r.bank_name || 'TPBank'}" style="${CSS_INPUT}">
                </div>
                <div style="${CSS_FIELD}">
                    <span style="${CSS_LABEL}">create_time</span>
                    <input data-t="w" data-i="${realIdx}" data-f="create_time" type="text" value="${r.create_time}" placeholder="HH:mm DD-MM-YYYY" style="${CSS_INPUT}">
                </div>
                <div style="${CSS_FIELD}">
                    <span style="${CSS_LABEL}">update_time</span>
                    <input data-t="w" data-i="${realIdx}" data-f="update_time" type="text" value="${r.update_time}" placeholder="HH:mm DD-MM-YYYY" style="${CSS_INPUT}">
                </div>
                <button data-t="w" data-d="${realIdx}" style="grid-column:1/-1;${CSS_BTN}">Xoa</button>
            </div>`;
        });
        html += `<button id="__add_w" style="width:100%;padding:6px;background:#2563eb;color:#fff;border:0;border-radius:5px;cursor:pointer;font-family:Arial,sans-serif;">+ Them dong rut</button>`;
        return html;
    }

    // ===== MENU =====
    function openMenu() {
        const old = document.getElementById('__m');
        if (old) old.remove();

        const ov = document.createElement('div');
        ov.id = '__m';
        ov.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,.7);z-index:2147483647;display:flex;align-items:center;justify-content:center;';

        const p = document.createElement('div');
        p.style.cssText = 'background:#1e1e1e;color:#eee;padding:16px;border-radius:8px;width:92%;max-width:540px;max-height:90vh;overflow:auto;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.4;';

        function renderAll() {
            p.innerHTML = `
                <h3 style="margin:0 0 10px;color:#4ade80;font-family:Arial,sans-serif;">FAKE DATA EDITOR</h3>
                <div id="__body">
                    ${buildMemberSection()}
                    ${buildWithdrawList()}
                </div>
                <div style="margin-top:12px;display:flex;gap:6px;flex-wrap:wrap;">
                    <button id="__apply" style="flex:1;padding:8px;background:#f59e0b;color:#000;border:0;border-radius:5px;cursor:pointer;font-family:Arial,sans-serif;font-weight:bold;">Ap dung ngay</button>
                    <button id="__s" style="flex:1;padding:8px;background:#16a34a;color:#fff;border:0;border-radius:5px;cursor:pointer;font-family:Arial,sans-serif;">Luu & Reload</button>
                    <button id="__c" style="flex:1;padding:8px;background:#555;color:#fff;border:0;border-radius:5px;cursor:pointer;font-family:Arial,sans-serif;">Dong</button>
                </div>
                <p style="margin:10px 0 0;color:#fbbf24;font-size:12px;">So TK nhap vao se tu an thanh *******XXXX. Time: HH:mm DD-MM-YYYY. Moi nhat tren dau.</p>
            `;
            bind();
        }

        function bind() {
            p.querySelectorAll('input').forEach(inp => {
                inp.addEventListener('input', () => {
                    const t = inp.dataset.t, f = inp.dataset.f, i = inp.dataset.i;
                    let v = inp.value;

                    if (t === 'member') {
                        const numeric = ['money','frozen_money','ticket','coin','vip','all_withdraw','all_pay','all_revenue','reach_status','reach_time'];
                        if (numeric.includes(f)) {
                            if (f === 'money' && !window.__M.money_old) window.__M.money_old = window.__M.money;
                            v = num(v);
                        }
                        if (f === 'bank_name') {
                            window.__M.bank_name = v;
                            saveM();
                            return;
                        }
                        window.__M[f] = v;
                        if (f === 'card_number_raw') {
                            window.__M.card_number = maskCard(v);
                            const prev = p.querySelector('#__m_card_preview');
                            if (prev) prev.textContent = maskCard(v);
                        }
                        saveM();
                    } else if (t === 'w') {
                        const idx = +i;
                        const numeric = ['money','fee','net_amount','status'];
                        if (numeric.includes(f)) v = num(v);
                        if (f === 'bank_name') {
                            window.__H[idx].bank_name = v;
                            saveW();
                            return;
                        }
                        window.__H[idx][f] = v;
                        if (f === 'money') window.__H[idx].amount = v;
                        if (f === 'status') window.__H[idx].status_text = ({0:'Cho',1:'Thanh cong',2:'That bai'})[v] || '?';
                        if (f === 'card_number_raw') window.__H[idx].card_number = maskCard(v);
                        saveW();
                    }
                });

                if (inp.dataset.f === 'create_time' || inp.dataset.f === 'update_time') {
                    inp.addEventListener('blur', () => {
                        const t = inp.dataset.t, f = inp.dataset.f, i = inp.dataset.i;
                        if (t !== 'w') return;
                        const d = parseTime(inp.value);
                        const norm = `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}-${pad(d.getMonth()+1)}-${d.getFullYear()}`;
                        inp.value = norm;
                        window.__H[+i][f] = norm;
                        saveW();
                    });
                }
            });

            p.querySelectorAll('button[data-d]').forEach(b => {
                b.addEventListener('click', () => {
                    window.__H.splice(+b.dataset.d, 1);
                    saveW();
                    renderAll();
                });
            });

            const addBtn = p.querySelector('#__add_w');
            if (addBtn) addBtn.addEventListener('click', () => {
                const t = nowStr();
                window.__H.unshift({
                    id: Date.now(), order_sn: "W" + Date.now(),
                    money: 0, amount: 0, fee: 0, net_amount: 0,
                    bank_name: "TPBank",
                    card_user: "NGUYEN BAO THIEN NHAN",
                    card_number: "*******8888", card_number_raw: "86282788888",
                    status: 1, status_text: "Thanh cong",
                    note: "fake",
                    create_time: t, update_time: t
                });
                saveW();
                renderAll();
            });

            p.querySelector('#__apply').addEventListener('click', applyNow);
            p.querySelector('#__s').addEventListener('click', () => {
                saveW(); saveM();
                ov.remove();
                location.reload();
            });
            p.querySelector('#__c').addEventListener('click', () => ov.remove());
        }

        renderAll();
        ov.appendChild(p);
        document.body.appendChild(ov);
    }

    document.addEventListener('dblclick', e => {
        if (/INPUT|TEXTAREA|BUTTON/.test(e.target.tagName)) return;
        openMenu();
    });

    console.log('%c[FAKE] Hook: ' + TARGET_WITHDRAW + ' + ' + TARGET_MEMBER, 'color:lime;font-weight:bold');
    console.log('%cDouble-click de mo menu', 'color:yellow');
})();
