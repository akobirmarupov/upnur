/* Ariza formasi: tekshirish, telefon niqobi va server.py orqali Telegram'ga yuborish */
(function () {
  "use strict";
  var form = document.getElementById("ariza-form");
  if (!form) return;

  var cfg = window.UPPRO_CONFIG || {};
  var SERVICES = {
    sayt: "Veb-sayt / internet do‘kon", bot: "Telegram bot", ilova: "Mobil ilova",
    erp: "ERP / avtomatlashtirish", monitoring: "Raqobatchilar monitoringi", boshqa: "Maslahat / boshqa"
  };
  var COOLDOWN_MS = 60 * 1000; // bir qurilmadan ketma-ket ariza oralig'i
  var phone = form.querySelector("#phone");
  var alertBox = form.querySelector(".form-alert");
  var submitBtn = form.querySelector("button[type=submit]");

  // ?xizmat=bot bo'lsa — xizmat oldindan tanlanadi
  var pre = new URLSearchParams(location.search).get("xizmat");
  if (pre && SERVICES[pre]) {
    var r = form.querySelector('input[name=xizmat][value="' + pre + '"]');
    if (r) r.checked = true;
  }

  // Telefon: (90) 123-45-67
  function digits(v) { return (v || "").replace(/\D/g, ""); }
  function formatPhone(d) {
    d = d.slice(0, 9);
    var out = "";
    if (d.length > 0) out = "(" + d.slice(0, 2);
    if (d.length >= 2) out += ") ";
    if (d.length > 2) out += d.slice(2, 5);
    if (d.length > 5) out += "-" + d.slice(5, 7);
    if (d.length > 7) out += "-" + d.slice(7, 9);
    return out;
  }
  phone.addEventListener("input", function () {
    var d = digits(phone.value);
    if (d.indexOf("998") === 0 && d.length > 9) d = d.slice(3); // +998 bilan qo'yilsa
    phone.value = formatPhone(d);
  });

  function setError(name, msg) {
    var field = form.querySelector('[data-field="' + name + '"]');
    if (!field) return;
    field.classList.toggle("is-error", !!msg);
    var e = field.querySelector(".err");
    if (e && msg) e.textContent = msg;
  }

  function validate() {
    var ok = true;
    var nameRe = /^[A-Za-zА-Яа-яЁёЎўҚқҒғҲҳʻʼ'‘’`\- ]{2,40}$/;
    if (!nameRe.test(form.ism.value.trim())) { setError("ism", "Ismingizni to‘g‘ri kiriting"); ok = false; } else setError("ism");
    if (digits(phone.value).length !== 9) { setError("phone", "Telefon raqamini to‘liq kiriting: (90) 123-45-67"); ok = false; } else setError("phone");
    if (!form.querySelector("input[name=xizmat]:checked")) { setError("xizmat", "Xizmatni tanlang"); ok = false; } else setError("xizmat");
    return ok;
  }
  form.addEventListener("input", function (e) {
    var f = e.target.closest("[data-field]");
    if (f && f.classList.contains("is-error")) validate();
  });
  form.addEventListener("change", function (e) {
    if (e.target.name === "xizmat") setError("xizmat");
  });

  function showAlert(msg) { alertBox.textContent = msg; alertBox.classList.add("is-error"); }
  function hideAlert() { alertBox.classList.remove("is-error"); }

  function lastSent() { try { return +localStorage.getItem("uppro_ariza_at") || 0; } catch (e) { return 0; } }
  function markSent() { try { localStorage.setItem("uppro_ariza_at", String(Date.now())); } catch (e) { /* bo'lmasa ham mayli */ } }

  var ERRORS = {
    invalid: "Ma’lumotlarni tekshirib, qaytadan yuboring.",
    too_many: "Juda ko‘p ariza yuborildi. 10 daqiqadan so‘ng urinib ko‘ring.",
    not_configured: "Ariza qabul qilish hali sozlanmagan. Iltimos, Telegram orqali yozing."
  };

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    hideAlert();
    if (form.website && form.website.value) return; // bot-spam tuzog'i
    if (!validate()) {
      var first = form.querySelector(".is-error input");
      if (first) first.focus();
      return;
    }
    var wait = COOLDOWN_MS - (Date.now() - lastSent());
    if (wait > 0) {
      showAlert("Arizangiz yuborilgan. Yana yuborish uchun " + Math.ceil(wait / 1000) + " soniya kuting.");
      return;
    }

    var xizmat = form.querySelector("input[name=xizmat]:checked").value;
    var payload = {
      ism: form.ism.value.trim(),
      kompaniya: form.kompaniya.value.trim(),
      phone: digits(phone.value),
      xizmat: xizmat,
      izoh: form.izoh.value.trim(),
      website: form.website ? form.website.value : ""
    };

    submitBtn.disabled = true;
    submitBtn.classList.add("is-loading");

    fetch(cfg.API_ARIZA || "/api/ariza", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          if (!res.ok || !data.ok) throw new Error((data && data.error) || "send_failed");
        });
      })
      .then(function () {
        markSent();
        form.querySelector(".form-body").hidden = true;
        var s = document.querySelector(".success");
        s.querySelector("[data-name]").textContent = payload.ism;
        s.querySelector("[data-service]").textContent = SERVICES[xizmat];
        s.classList.add("is-shown");
        s.scrollIntoView({ behavior: "smooth", block: "center" });
      })
      .catch(function (err) {
        showAlert(ERRORS[err && err.message] || "Ariza yuborilmadi. Internetni tekshirib, qaytadan urinib ko‘ring yoki Telegram’da yozing.");
      })
      .finally(function () {
        submitBtn.disabled = false;
        submitBtn.classList.remove("is-loading");
      });
  });

  var again = document.querySelector("[data-again]");
  if (again) again.addEventListener("click", function () {
    form.reset();
    form.querySelector(".form-body").hidden = false;
    document.querySelector(".success").classList.remove("is-shown");
  });
})();
