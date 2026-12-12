(function () {
    'use strict';

    const TARGET = '/api/withdraw/index';
    const STORE = '__fwh';

    // ---- Helpers ----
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
        // "HH:mm DD-MM-YYYY" -> Date, fallback now
        try {
            const m = String(str).match(/^(\d{1,2}):(\d{2})\s+(\d{1,2})-(\d{1,2})-(\d{4})$/);
            if (!m) return new Date();
            return new Date(+m[5], +m[4]-1, +m[3], +m[1], +m[2]);
        } catch { return new Date(); }
    };

    // ---- Load or init history ----
    let H;
    try { H = JSON.parse(localStorage.getItem(STORE) || '[]'); } catch { H = []; }
    if (!Array.isArray(H) || !H.length) {
        H = [{
            id: 1,
            order_sn: "W" + Date.now(),
            money: 500000, amount: 500000,
            fee: 35000, net_amount: 465000,
            bank_name: "TPBank",
            card_user: "NGUYEN BAO THIEN NHAN",
            card_number: "*******8888",
            card_number_raw: "86282788888",   // <-- số thật để edit
            status: 1, status_text: "Thành công",
            note: "fake",
            create_time: nowStr(),
            update_time: nowStr()
        }];
    }
    // đảm bảo record cũ có card_number_raw
    H.forEach(r => { if (!r.card_number_raw) r.card_number_raw = String(r.card_number || '').replace(/\*/g, '') || '86282788888'; });
    window.__H = H;

    const save = () => { try { localStorage.setItem(STORE, JSON.stringify(window.__H)); } catch {} };

    // ---- Fake response ----
    const fake = j => {
        if (j && j.data) j.data.withdraw = JSON.parse(JSON.stringify(window.__H));
        return j;
    };

    // ---- Hook fetch ----
    const origFetch = window.fetch;
    window.fetch = async function (...args) {
        const url = typeof args[0] === 'string' ? args[0] : (args[0]?.url || '');
        const res = await origFetch.apply(this, args);
        if (url.includes(TARGET)) {
            try {
                return new Response(JSON.stringify(fake(await res.clone().json())), {
                    status: res.status,
                    headers: { 'Content-Type': 'application/json' }
                });
            } catch {}
        }
        return res;
    };

    // ---- Hook XHR ----
    const OrigXHR = window.XMLHttpRequest;
    function FakeXHR() {
        const xhr = new OrigXHR();
        const _open = xhr.open;
        let url = '';
        xhr.open = function (m, u, ...r) { url = u; return _open.call(xhr, m, u, ...r); };
        xhr.addEventListener('readystatechange', () => {
            if (xhr.readyState === 4 && url.includes(TARGET)) {
                try {
                    const j = fake(JSON.parse(xhr.responseText));
                    const t = JSON.stringify(j);
                    Object.defineProperty(xhr, 'responseText', { value: t, configurable: true });
                    Object.defineProperty(xhr, 'response', {
                        value: xhr.responseType === 'json' ? j : t, configurable: true
                    });
                } catch {}
            }
        });
        return xhr;
    }
    FakeXHR.prototype = OrigXHR.prototype;
    window.XMLHttpRequest = FakeXHR;

    // ---- Menu ----
    const CSS_INPUT = 'padding:5px;background:#111;color:#fff;border:1px solid #444;border-radius:3px;font-family:Arial,sans-serif;font-size:13px;width:100%;box-sizing:border-box;';

    function openMenu() {
        const old = document.getElementById('__m');
        if (old) old.remove();

        const ov = document.createElement('div');
        ov.id = '__m';
        ov.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,.7);z-index:2147483647;display:flex;align-items:center;justify-content:center;';

        const p = document.createElement('div');
        p.style.cssText = 'background:#1e1e1e;color:#eee;padding:16px;border-radius:8px;width:92%;max-width:520px;max-height:88vh;overflow:auto;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.4;';
        p.innerHTML = `
            <h3 style="margin:0 0 10px;color:#4ade80;font-family:Arial,sans-serif;">FAKE WITHDRAW</h3>
            <div id="__r"></div>
            <div style="margin-top:12px;display:flex;gap:6px;flex-wrap:wrap;">
                <button id="__a" style="flex:1;padding:8px;background:#2563eb;color:#fff;border:0;border-radius:5px;cursor:pointer;font-family:Arial,sans-serif;">+ Dong</button>
                <button id="__s" style="flex:1;padding:8px;background:#16a34a;color:#fff;border:0;border-radius:5px;cursor:pointer;font-family:Arial,sans-serif;">Luu & Reload</button>
                <button id="__c" style="flex:1;padding:8px;background:#555;color:#fff;border:0;border-radius:5px;cursor:pointer;font-family:Arial,sans-serif;">Dong</button>
            </div>
            <p style="margin:10px 0 0;color:#fbbf24;font-size:12px;">So TK nhap vao se tu an thanh *******XXXX. Time dinh dang HH:mm DD-MM-YYYY.</p>
        `;

        ov.appendChild(p);
        document.body.appendChild(ov);

        const rb = p.querySelector('#__r');

        function render() {
            rb.innerHTML = '';
            window.__H.forEach((r, i) => {
                const box = document.createElement('div');
                box.style.cssText = 'background:#2a2a2a;padding:8px;border-radius:5px;margin-bottom:8px;display:grid;grid-template-columns:1fr 1fr;gap:5px;';

                // Hàng 1: money, fee
                box.innerHTML += `<input data-i="${i}" data-f="money" type="number" value="${r.money}" placeholder="Tien" style="${CSS_INPUT}">`;
                box.innerHTML += `<input data-i="${i}" data-f="fee" type="number" value="${r.fee}" placeholder="Phi" style="${CSS_INPUT}">`;

                // Hàng 2: net, status
                box.innerHTML += `<input data-i="${i}" data-f="net_amount" type="number" value="${r.net_amount}" placeholder="Thuc nhan" style="${CSS_INPUT}">`;
                box.innerHTML += `<input data-i="${i}" data-f="status" type="number" value="${r.status}" placeholder="Status (1=OK)" style="${CSS_INPUT}">`;

                // Hàng 3: card_number_raw (full width)
                box.innerHTML += `<div style="grid-column:1/-1;display:flex;flex-direction:column;gap:2px;">
                    <span style="font-size:11px;color:#aaa;">So tai khoan (nhap so that, se tu an)</span>
                    <input data-i="${i}" data-f="card_number_raw" type="text" value="${r.card_number_raw || ''}" placeholder="86282788888" style="${CSS_INPUT}">
                    <span style="font-size:11px;color:#6cf;">Hien thi: <b>${maskCard(r.card_number_raw)}</b></span>
                </div>`;

                // Hàng 4: create_time, update_time
                box.innerHTML += `<div style="display:flex;flex-direction:column;gap:2px;">
                    <span style="font-size:11px;color:#aaa;">create_time</span>
                    <input data-i="${i}" data-f="create_time" type="text" value="${r.create_time}" placeholder="HH:mm DD-MM-YYYY" style="${CSS_INPUT}">
                </div>`;
                box.innerHTML += `<div style="display:flex;flex-direction:column;gap:2px;">
                    <span style="font-size:11px;color:#aaa;">update_time</span>
                    <input data-i="${i}" data-f="update_time" type="text" value="${r.update_time}" placeholder="HH:mm DD-MM-YYYY" style="${CSS_INPUT}">
                </div>`;

                // Nút xóa
                box.innerHTML += `<button data-d="${i}" style="grid-column:1/-1;padding:5px;background:#dc2626;color:#fff;border:0;border-radius:3px;cursor:pointer;font-family:Arial,sans-serif;">Xoa</button>`;

                rb.appendChild(box);
            });

            // Event binding
            rb.querySelectorAll('input').forEach(inp => {
                inp.addEventListener('input', () => {
                    const i = +inp.dataset.i, f = inp.dataset.f;
                    let v = inp.value;

                    if (['money','fee','net_amount','status'].includes(f)) v = Number(v) || 0;

                    window.__H[i][f] = v;

                    if (f === 'money') window.__H[i].amount = v;
                    if (f === 'status') {
                        window.__H[i].status_text = ({0:'Cho',1:'Thanh cong',2:'That bai'})[v] || '?';
                    }
                    if (f === 'card_number_raw') {
                        // tự ẩn sao
                        window.__H[i].card_number = maskCard(v);
                        // cập nhật label hiển thị
                        const label = inp.parentElement.querySelector('span:last-child b');
                        if (label) label.textContent = maskCard(v);
                    }
                    if (f === 'create_time' || f === 'update_time') {
                        // chuẩn hóa lại format
                        const d = parseTime(v);
                        const norm = `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}-${pad(d.getMonth()+1)}-${d.getFullYear()}`;
                        // chỉ chuẩn hóa khi blur, không ép khi đang gõ
                    }

                    save();
                });

                // Khi blur thì chuẩn hóa time
                if (inp.dataset.f === 'create_time' || inp.dataset.f === 'update_time') {
                    inp.addEventListener('blur', () => {
                        const i = +inp.dataset.i, f = inp.dataset.f;
                        const d = parseTime(inp.value);
                        const norm = `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}-${pad(d.getMonth()+1)}-${d.getFullYear()}`;
                        inp.value = norm;
                        window.__H[i][f] = norm;
                        save();
                    });
                }
            });

            rb.querySelectorAll('[data-d]').forEach(b => {
                b.addEventListener('click', () => {
                    window.__H.splice(+b.dataset.d, 1);
                    save();
                    render();
                });
            });
        }

        render();

        // + Dòng
        p.querySelector('#__a').onclick = () => {
            const t = nowStr();
            window.__H.push({
                id: Date.now(),
                order_sn: "W" + Date.now(),
                money: 0, amount: 0, fee: 0, net_amount: 0,
                bank_name: "TPBank",
                card_user: "NGUYEN BAO THIEN NHAN",
                card_number: "*******8888",
                card_number_raw: "86282788888",
                status: 1, status_text: "Thanh cong",
                note: "fake",
                create_time: t, update_time: t
            });
            save();
            render();
        };

        // Lưu & Reload
        p.querySelector('#__s').onclick = () => {
            save();
            ov.remove();
            location.reload();
        };

        // Đóng
        p.querySelector('#__c').onclick = () => ov.remove();
    }

    document.addEventListener('dblclick', e => {
        if (/INPUT|TEXTAREA|BUTTON/.test(e.target.tagName)) return;
        openMenu();
    });

    console.log('%c[FAKE] Chan ' + TARGET, 'color:lime;font-weight:bold');
    console.log('%cDouble-click de mo menu', 'color:yellow');
})();
