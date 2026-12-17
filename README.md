# UpPro Group — veb-sayt

IT kompaniya sayti: xizmatlar, portfolio (jonli holat bilan) va ariza formasi.

## Sahifalar

| Fayl | Bo'lim |
|---|---|
| `index.html` | Bosh sahifa: xizmatlar, loyihalar, ish bosqichlari |
| `xizmatlar.html` | Sayt, bot, ilova, ERP, monitoring, maslahat |
| `loyihalar.html` | proMaster, TXD, Raqobat Monitor, Yukla bot |
| `biz-haqimizda.html` | Kompaniya haqida |
| `ariza.html` | Ariza formasi → server.py → Telegram |
| `404.html` | Topilmagan sahifa |

`ariza.html?xizmat=bot` (yoki `sayt`, `ilova`, `erp`, `monitoring`, `boshqa`) — xizmat oldindan tanlanadi.

## Ishga tushirish

```bash
python3 server.py                 # http://127.0.0.1:8070
PORT=9000 HOST=0.0.0.0 python3 server.py
```

Faqat Python standart kutubxonasi. Bot tokeni brauzerga chiqmaydi — `.env` da turadi:

```
TG_BOT_TOKEN=...   # @BotFather'dan, faqat arizalar uchun alohida bot
TG_CHAT_ID=...     # arizalar keladigan chat
```

* `POST /api/ariza` — arizani Telegram'ga yuboradi (bitta IP'dan 10 daqiqada 3 ta).
* `GET /api/status` — loyihalar ishlayaptimi (har 5 daqiqada tekshiriladi, `STATUS_TARGETS`).

## O'zgartirish

- Ranglar, shriftlar: `css/style.css` boshidagi `:root`.
- Telegram aloqa havolasi: `js/config.js` → `CONTACT_TG`.
- Logotiplar: `assets/img/`. Rasm manbalari: `assets/img/real/MANBALAR.md`.
