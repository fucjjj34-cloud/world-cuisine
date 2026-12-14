/* ==========================================================================
   Общая логика сайта «Кухни мира»:
   1. Определение пути до корня проекта и отрисовка сквозного меню
   2. Счётчик посещений на localStorage (сегодня / всего / 30 сек / имя / сброс)
   3. Генерация и скачивание PDF-версий рецептов
   ========================================================================== */

(function () {
  "use strict";

  // Определяем глубину вложенности текущей страницы относительно /world-cuisine/
  function getRootPrefix() {
    const path = window.location.pathname.replace(/\\/g, "/");
    const marker = "/world-cuisine/";
    const idx = path.lastIndexOf(marker);

    if (idx !== -1) {
      const subPath = path.slice(idx + marker.length);
      const parts = subPath.split("/").filter(Boolean);
      // Последний элемент — имя файла (например, index.html или french.html)
      const foldersCount = Math.max(0, parts.length - 1);
      return foldersCount === 0 ? "./" : "../".repeat(foldersCount);
    }

    // Запасной вариант при локальном открытии или другом имени папки
    const knownFolders = [
      "/recipes/french/",
      "/recipes/italian/",
      "/recipes/chinese/",
      "/recipes/japanese/",
      "/recipes/indian/",
      "/recipes/mexican/",
      "/recipes/drinks/"
    ];
    if (knownFolders.some((f) => path.includes(f))) {
      return "../../";
    }
    if (
      path.includes("/about/") ||
      path.includes("/cuisines/") ||
      path.includes("/recipes/") ||
      path.includes("/gallery/")
    ) {
      return "../";
    }
    return "./";
  }

  const ROOT = getRootPrefix();

  // Сквозное меню согласно логической структуре
  const NAV_ITEMS = [
    { label: "Главная", href: "index.html" },
    { label: "Кухни мира", href: "cuisines/index.html" },
    { label: "Рецепты", href: "recipes/index.html" },
    { label: "Десерты", href: "recipes/french/desserts.html" },
    { label: "Напитки", href: "recipes/drinks/drinks.html" },
    { label: "Галерея", href: "gallery/index.html" },
    { label: "О проекте", href: "about/index.html" },
    { label: "Контакты", href: "about/contacts.html" }
  ];

  function renderNavigation() {
    const navContainer = document.querySelector("[data-main-nav]");
    if (!navContainer) return;

    const currentPath = window.location.pathname.replace(/\\/g, "/");
    navContainer.innerHTML = NAV_ITEMS.map((item) => {
      const fullHref = ROOT + item.href;
      // Сравниваем полный путь, чтобы index.html разделов не считался главной
      const itemPath = new URL(fullHref, window.location.href).pathname;
      const isActive = itemPath === window.location.pathname.replace(/\/$/, "/index.html");
      const activeClass = isActive ? ' class="active"' : "";
      return `<a href="${fullHref}"${activeClass}>${item.label}</a>`;
    }).join("");

    // Обновляем ссылки логотипа и баннера, если они помечены data-root-src
    document.querySelectorAll("[data-root-src]").forEach((el) => {
      const rel = el.getAttribute("data-root-src");
      if (rel) {
        el.setAttribute("src", ROOT + rel);
      }
    });

    document.querySelectorAll("[data-root-href]").forEach((el) => {
      const rel = el.getAttribute("data-root-href");
      if (rel) {
        el.setAttribute("href", ROOT + rel);
      }
    });
  }

  // ---------- Счётчик посещений на localStorage ----------

  function readNumber(key) {
    const raw = parseInt(localStorage.getItem(key) || "0", 10);
    return Number.isNaN(raw) || raw < 0 ? 0 : raw;
  }

  function getWord(n) {
    const last = n % 10;
    const lastTwo = n % 100;
    if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) {
      return "раза";
    }
    return "раз";
  }

  function setCounterColor(el, n) {
    if (!el) return;
    el.style.color = n > 10 ? "red" : "#d4af37";
  }

  function initVisitCounter() {
    const widget = document.querySelector("[data-visit-counter]");
    if (!widget) return;

    const todayStr = new Date().toDateString();
    const savedDate = localStorage.getItem("wc_lastDate");
    const now = Date.now();
    const lastVisitTime = readNumber("wc_lastVisitTime");

    let visits = readNumber("wc_visits");
    let totalVisits = readNumber("wc_totalVisits");
    let skipped = false;

    if (savedDate !== todayStr) {
      // Новый день: счётчик за сегодня начинается с 1, общий растёт
      visits = 1;
      totalVisits += 1;
      localStorage.setItem("wc_lastDate", todayStr);
    } else if (lastVisitTime > 0 && now - lastVisitTime >= 0 && now - lastVisitTime < 30000) {
      // Защита от накрутки обновлениями в течение 30 секунд
      skipped = true;
    } else {
      visits += 1;
      totalVisits += 1;
    }

    if (!skipped) {
      localStorage.setItem("wc_visits", String(visits));
      localStorage.setItem("wc_totalVisits", String(totalVisits));
      localStorage.setItem("wc_lastVisitTime", String(now));
    }

    const todayEl = widget.querySelector("[data-today-date]");
    if (todayEl) {
      todayEl.textContent = new Date().toLocaleDateString("ru-RU");
    }

    const skipNoteEl = widget.querySelector("[data-skip-note]");
    if (skipNoteEl) {
      skipNoteEl.style.display = skipped ? "block" : "none";
    }

    function updateUI() {
      const countEl = widget.querySelector("[data-today-count]");
      const countWordEl = widget.querySelector("[data-today-word]");
      const todayBoxEl = widget.querySelector("[data-today-box]");

      const totalEl = widget.querySelector("[data-total-count]");
      const totalWordEl = widget.querySelector("[data-total-word]");
      const totalBoxEl = widget.querySelector("[data-total-box]");

      if (countEl) countEl.textContent = String(visits);
      if (countWordEl) countWordEl.textContent = getWord(visits);
      setCounterColor(todayBoxEl, visits);

      if (totalEl) totalEl.textContent = String(totalVisits);
      if (totalWordEl) totalWordEl.textContent = getWord(totalVisits);
      setCounterColor(totalBoxEl, totalVisits);

      const savedName = (localStorage.getItem("wc_userName") || "").trim();
      const nameFormBlock = widget.querySelector("[data-name-form-block]");
      const greetingBlock = widget.querySelector("[data-greeting-block]");
      const greetingText = widget.querySelector("[data-greeting-text]");

      if (savedName !== "") {
        if (greetingText) {
          greetingText.textContent =
            "Привет, " +
            savedName +
            "! Ты зашёл(а) сегодня " +
            visits +
            "\u00A0" +
            getWord(visits) +
            ", а всего\u00A0— " +
            totalVisits +
            "\u00A0" +
            getWord(totalVisits) +
            ".";
        }
        if (nameFormBlock) nameFormBlock.style.display = "none";
        if (greetingBlock) greetingBlock.style.display = "block";
      } else {
        if (nameFormBlock) nameFormBlock.style.display = "block";
        if (greetingBlock) greetingBlock.style.display = "none";
      }
    }

    // Кнопка «Уменьшить на 1» (не ниже 0)
    const decBtn = widget.querySelector("[data-dec-btn]");
    if (decBtn) {
      decBtn.addEventListener("click", () => {
        if (visits > 0) {
          visits -= 1;
        }
        localStorage.setItem("wc_visits", String(visits));
        updateUI();
      });
    }

    // Кнопка «Сбросить счётчик» (сбрасывает счётчик за сегодня, общий не трогает)
    const resetBtn = widget.querySelector("[data-reset-btn]");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        visits = 0;
        localStorage.setItem("wc_visits", "0");
        updateUI();
      });
    }

    // Сохранение имени
    const nameForm = widget.querySelector("[data-name-form]");
    if (nameForm) {
      nameForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const input = widget.querySelector("[data-name-input]");
        const errorEl = widget.querySelector("[data-name-error]");
        const val = (input ? input.value : "").trim();

        if (!val) {
          if (errorEl) errorEl.textContent = "Введите имя";
          return;
        }

        localStorage.setItem("wc_userName", val);
        if (input) input.value = "";
        if (errorEl) errorEl.textContent = "";
        updateUI();
      });
    }

    // Кнопка «Забыть меня» — очищает localStorage
    const forgetBtn = widget.querySelector("[data-forget-btn]");
    if (forgetBtn) {
      forgetBtn.addEventListener("click", () => {
        localStorage.clear();
        visits = 0;
        totalVisits = 0;
        const input = widget.querySelector("[data-name-input]");
        const errorEl = widget.querySelector("[data-name-error]");
        if (input) input.value = "";
        if (errorEl) errorEl.textContent = "";
        if (skipNoteEl) skipNoteEl.style.display = "none";
        updateUI();
      });
    }

    updateUI();
  }

  // ---------- Генерация и скачивание PDF-рецептов ----------

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function extractRecipeFromDom(btn) {
    const section = btn.closest("section.section");
    if (!section) return null;

    const titleEl = section.querySelector("h1, h2");
    const title = titleEl ? titleEl.textContent.trim() : "";

    const metaBadges = Array.from(
      section.querySelectorAll(".cross-links__list span")
    )
      .map((el) => el.textContent.trim())
      .filter(Boolean);

    const firstParagraph = section.querySelector(":scope > p");
    const description = firstParagraph ? firstParagraph.textContent.trim() : "";

    const rows = Array.from(section.querySelectorAll("table tbody tr")).map((tr) => {
      const cells = Array.from(tr.querySelectorAll("td")).map((td) =>
        td.textContent.trim()
      );
      return {
        ingredient: cells[0] || "",
        amount: cells[1] || "",
        note: cells[2] || ""
      };
    }).filter((r) => r.ingredient || r.amount || r.note);

    const steps = Array.from(section.querySelectorAll(":scope > ol li"))
      .map((li) => li.textContent.trim())
      .filter(Boolean);

    if (!title && rows.length === 0 && steps.length === 0) {
      return null;
    }

    return {
      title,
      metaBadges,
      description,
      rows,
      steps
    };
  }

  function openRecipePrintSheet(recipeData) {
    const existingSheet = document.getElementById("wc-recipe-print-sheet");
    if (existingSheet) {
      existingSheet.remove();
    }

    const badgesHtml = recipeData.metaBadges.length
      ? `<div class="recipe-print-sheet__badges">${recipeData.metaBadges
          .map((b) => `<span class="recipe-print-sheet__badge">${escapeHtml(b)}</span>`)
          .join("")}</div>`
      : "";

    const descriptionHtml = recipeData.description
      ? `<p class="recipe-print-sheet__desc">${escapeHtml(recipeData.description)}</p>`
      : "";

    const tableRowsHtml = recipeData.rows
      .map(
        (r) => `
          <tr>
            <td>${escapeHtml(r.ingredient)}</td>
            <td>${escapeHtml(r.amount)}</td>
            <td>${escapeHtml(r.note)}</td>
          </tr>
        `
      )
      .join("");

    const ingredientsTableHtml = recipeData.rows.length
      ? `
        <section class="recipe-print-sheet__box">
          <h2>Ингредиенты</h2>
          <table class="recipe-print-sheet__table">
            <thead>
              <tr>
                <th>Ингредиент</th>
                <th>Количество</th>
                <th>Примечание</th>
              </tr>
            </thead>
            <tbody>${tableRowsHtml}</tbody>
          </table>
        </section>
      `
      : "";

    const stepsHtml = recipeData.steps
      .map((step) => `<li>${escapeHtml(step)}</li>`)
      .join("");

    const stepsSectionHtml = recipeData.steps.length
      ? `
        <section class="recipe-print-sheet__box">
          <h2>Пошаговое приготовление</h2>
          <ol>${stepsHtml}</ol>
        </section>
      `
      : "";

    const sheet = document.createElement("div");
    sheet.id = "wc-recipe-print-sheet";
    sheet.className = "recipe-print-sheet";
    sheet.innerHTML = `
      <div class="recipe-print-sheet__header">
        <div class="recipe-print-sheet__brand">Кухни мира</div>
        <div class="recipe-print-sheet__meta">Карточка рецепта</div>
      </div>
      <h1 class="recipe-print-sheet__title">${escapeHtml(recipeData.title)}</h1>
      ${badgesHtml}
      ${descriptionHtml}
      <div class="recipe-print-sheet__grid">
        ${ingredientsTableHtml}
        ${stepsSectionHtml}
      </div>
      <footer class="recipe-print-sheet__footer">
        Проект «Кухни мира» — домашние рецепты
      </footer>
    `;

    document.body.appendChild(sheet);

    const cleanup = () => {
      const current = document.getElementById("wc-recipe-print-sheet");
      if (current) current.remove();
      window.removeEventListener("afterprint", cleanup);
    };

    window.addEventListener("afterprint", cleanup);
    window.print();
    setTimeout(cleanup, 15000);
  }

  function initPdfRecipeDownloads() {
    document.querySelectorAll("[data-download-pdf]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const domRecipe = extractRecipeFromDom(btn);
        if (domRecipe) {
          openRecipePrintSheet(domRecipe);
          return;
        }

        const title = btn.getAttribute("data-recipe-title") || "Рецепт";
        const cuisine = btn.getAttribute("data-recipe-cuisine") || "Кухни мира";
        const ingredients = (btn.getAttribute("data-recipe-ingredients") || "")
          .split("|")
          .map((s) => s.trim())
          .filter(Boolean)
          .map((item) => ({ ingredient: item, amount: "", note: "" }));
        const steps = (btn.getAttribute("data-recipe-steps") || "")
          .split("|")
          .map((s) => s.trim())
          .filter(Boolean);

        openRecipePrintSheet({
          title,
          metaBadges: [cuisine],
          description: "",
          rows: ingredients,
          steps
        });
      });
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    renderNavigation();
    initVisitCounter();
    initPdfRecipeDownloads();
  });
})();