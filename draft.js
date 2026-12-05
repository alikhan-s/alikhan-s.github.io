/* ==========================================================================
   UX WIREFRAME INTERACTION SCRIPT (Vanilla JS, file:/// compatible)
   ========================================================================== */

(function () {
  "use strict";

  var NOTES_STORAGE_KEY = "ux_wireframe_show_notes";

  var CASE_STUDIES = {
    "cinema-booking": {
      title: "Cinema Ticket Booking Backend",
      meta: "Backend · Spring Boot / PostgreSQL",
      context:
        "A booking service for managing movie catalogs, theater halls, screening schedules, users, and ticket reservations with clear API documentation and reliable persistence.",
      architecture:
        "Layered Spring Boot architecture separating REST Controllers, Service business logic, DAO/JPA repositories, and relational PostgreSQL schema with Swagger/OpenAPI documentation.",
      architectureSlot:
        "[Architecture Diagram Slot: Client / Swagger UI -> REST Controllers -> Service Layer -> JPA/DAO -> PostgreSQL]",
      highlights: [
        "Implemented RESTful endpoints for theaters, movies, screenings, and user reservations.",
        "Structured DAO + JPA/Hibernate data access layer backed by PostgreSQL.",
        "Added Swagger/OpenAPI endpoints so reviewers and frontend clients can inspect contracts immediately."
      ],
      outcome:
        "Working source repository published on GitHub. [Draft Slot: add test coverage %, sample latency, or deployed demo link if added later]",
      repoUrl: "https://github.com/alikhan-s/cinematicketbooking-dao"
    },
    "project-slot-2": {
      title: "[Key Project Slot #2 — High-Load / Core Backend]",
      meta: "Backend · [Year / Status Slot]",
      context:
        "[Draft Context: describe the real backend bottleneck, integration challenge, or distributed workflow this project solves.]",
      architecture:
        "[Draft Architecture: document service boundaries, async messaging or caching choices, and trade-offs made.]",
      architectureSlot:
        "[Architecture Diagram Slot: API Gateway -> Core Service -> Queue / Cache -> Primary DB]",
      highlights: [
        "[Implementation detail #1: e.g. idempotency, schema design, or concurrency strategy]",
        "[Implementation detail #2: e.g. automated integration tests / container setup]",
        "[Implementation detail #3: e.g. observability, health checks, or error handling]"
      ],
      outcome:
        "[Draft Outcome: replace with concrete throughput, latency, reliability, or adoption result.]",
      repoUrl: "https://github.com/alikhan-s"
    },
    "project-slot-3": {
      title: "[Key Project Slot #3 — Applied AI / Automation Tool]",
      meta: "AI & Tools · [Year / Status Slot]",
      context:
        "[Draft Context: describe the manual workflow or developer problem and why automation/AI improved it.]",
      architecture:
        "[Draft Architecture: input ingestion, LLM/classifier or script pipeline, validation step, and output format.]",
      architectureSlot:
        "[Architecture Diagram Slot: Input / Docs -> Processing Pipeline -> Validation -> Actionable Output]",
      highlights: [
        "[Implementation detail #1: e.g. Python/Java integration or structured prompt/classification pipeline]",
        "[Implementation detail #2: e.g. guardrails, evaluation checks, or CLI ergonomics]",
        "[Implementation detail #3: e.g. packaging and repeatable execution]"
      ],
      outcome:
        "[Draft Outcome: replace with time saved, accuracy metric, or practical engineering takeaway.]",
      repoUrl: "https://github.com/alikhan-s"
    },
    "project-slot-4": {
      title: "[Project Slot #4 — Full-Stack / Engineering Hub Build]",
      meta: "Full-Stack · [Year / Status Slot]",
      context:
        "[Draft Context: describe an end-to-end product or personal engineering hub tool built from API to user interface.]",
      architecture:
        "[Draft Architecture: backend API contract, state/data flow, and clean UI layer.]",
      architectureSlot:
        "[Architecture Diagram Slot: Frontend UI -> REST API -> Backend Logic -> Storage]",
      highlights: [
        "[Implementation detail #1: API contract & frontend integration]",
        "[Implementation detail #2: responsive UX flow & validation]",
        "[Implementation detail #3: deployment pipeline]"
      ],
      outcome:
        "[Draft Outcome: replace with live URL or user feedback summary.]",
      repoUrl: "https://github.com/alikhan-s"
    }
  };

  var CONTACT_INTENTS = {
    hiring: {
      title: "Hiring / Full-Time Role",
      intro:
        "Best for recruiters, HR, and engineering managers reviewing my fit for Backend or Software Engineer positions.",
      checklist: [
        "Role level, primary stack, and team context",
        "Work format (Remote, Hybrid, or Astana) and location expectations",
        "Link to job description or timeline for an intro call"
      ],
      subject: "Backend / Software Engineer role — [Company]",
      body:
        "Hi Alikhan,\n\nI reviewed your projects on alikhan-s.github.io and would like to discuss a [Backend / Software Engineer] role at [Company].\n\n- Format: [Remote / Hybrid / Astana]\n- Stack: [e.g., Java, Spring Boot, PostgreSQL]\n- Next step: [Link or preferred time]\n\nBest regards,"
    },
    consulting: {
      title: "Project / Consulting",
      intro:
        "Best for founders, startups, and teams looking for backend architecture, API development, or practical AI/automation builds.",
      checklist: [
        "Short summary of what needs to be built or fixed",
        "Target timeline and current project stage (new build vs existing codebase)",
        "Preferred stack or integration constraints"
      ],
      subject: "Project inquiry — [Short Topic]",
      body:
        "Hi Alikhan,\n\nI saw your work on alikhan-s.github.io and want to discuss a project.\n\n- Goal: [What we are building]\n- Timeline: [Target dates]\n- Context: [Existing stack or link]\n\nLet me know your availability for a quick chat."
    },
    general: {
      title: "General / Networking",
      intro:
        "Best for fellow engineers, open-source collaboration, or technical questions about a repository.",
      checklist: [
        "Repository or topic you are reaching out about",
        "Context or question",
        "Where you prefer to continue the conversation"
      ],
      subject: "Hello from [Your Name] — [Topic]",
      body:
        "Hi Alikhan,\n\nReaching out regarding [repository / technical topic].\n\n[Your message]\n\nBest,"
    }
  };

  function safeGetStorage(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }

  function safeSetStorage(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (e) {
      // Ignore storage errors under strict file:// privacy settings
    }
  }

  function copyText(text, triggerEl) {
    if (!text) return;

    function showFeedback() {
      if (!triggerEl) return;
      var original = triggerEl.getAttribute("data-original-label") || triggerEl.textContent;
      triggerEl.setAttribute("data-original-label", original);
      triggerEl.textContent = "Copied!";
      window.setTimeout(function () {
        triggerEl.textContent = original;
      }, 1600);
    }

    function fallbackCopy() {
      var area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand("copy");
        showFeedback();
      } catch (err) {
        // Clipboard blocked by browser
      }
      document.body.removeChild(area);
    }

    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(text).then(showFeedback, fallbackCopy);
    } else {
      fallbackCopy();
    }
  }

  function initUxNotesToggle() {
    var checkbox = document.getElementById("ux-notes-toggle");
    var saved = safeGetStorage(NOTES_STORAGE_KEY);
    var showNotes = saved !== "false";

    document.body.classList.toggle("hide-ux-notes", !showNotes);
    if (!checkbox) return;

    checkbox.checked = showNotes;
    checkbox.addEventListener("change", function () {
      var visible = checkbox.checked;
      document.body.classList.toggle("hide-ux-notes", !visible);
      safeSetStorage(NOTES_STORAGE_KEY, String(visible));
    });
  }

  function initMobileNav() {
    var toggle = document.getElementById("nav-toggle");
    var nav = document.getElementById("site-nav");
    if (!toggle || !nav) return;

    toggle.addEventListener("click", function () {
      var isOpen = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", String(isOpen));
    });
  }

  function initCopyButtons() {
    var emailButtons = document.querySelectorAll("[data-copy-email]");
    for (var i = 0; i < emailButtons.length; i += 1) {
      (function (btn) {
        btn.addEventListener("click", function () {
          copyText(btn.getAttribute("data-copy-email"), btn);
        });
      })(emailButtons[i]);
    }
  }

  function initProjectsPage() {
    var filterButtons = document.querySelectorAll("[data-filter]");
    var cards = document.querySelectorAll(".project-card[data-category]");
    var countEl = document.getElementById("projects-count");
    var dialog = document.getElementById("case-dialog");

    if (filterButtons.length > 0 && cards.length > 0) {
      var applyFilter = function (category) {
        var visibleCount = 0;
        for (var i = 0; i < cards.length; i += 1) {
          var card = cards[i];
          var matches =
            category === "all" || card.getAttribute("data-category") === category;
          card.hidden = !matches;
          if (matches) visibleCount += 1;
        }
        for (var j = 0; j < filterButtons.length; j += 1) {
          var btn = filterButtons[j];
          btn.setAttribute(
            "aria-pressed",
            String(btn.getAttribute("data-filter") === category)
          );
        }
        if (countEl) {
          countEl.textContent =
            "Showing " + visibleCount + " of " + cards.length + " projects";
        }
      };

      for (var k = 0; k < filterButtons.length; k += 1) {
        (function (btn) {
          btn.addEventListener("click", function () {
            applyFilter(btn.getAttribute("data-filter") || "all");
          });
        })(filterButtons[k]);
      }
    }

    if (!dialog) return;

    var titleEl = document.getElementById("case-title");
    var metaEl = document.getElementById("case-meta");
    var contextEl = document.getElementById("case-context");
    var archEl = document.getElementById("case-architecture");
    var archSlotEl = document.getElementById("case-arch-slot");
    var highlightsEl = document.getElementById("case-highlights");
    var outcomeEl = document.getElementById("case-outcome");
    var repoLinkEl = document.getElementById("case-repo-link");
    var discussLinkEl = document.getElementById("case-discuss-link");
    var closeBtn = document.getElementById("case-close");

    function updateHash(slug) {
      try {
        if (slug) {
          window.history.replaceState(null, "", "#" + slug);
        } else if (window.location.hash) {
          window.history.replaceState(
            null,
            "",
            window.location.pathname + window.location.search
          );
        }
      } catch (e) {
        // Fallback if replaceState is restricted
      }
    }

    function openCaseStudy(slug) {
      var data = CASE_STUDIES[slug];
      if (!data) return;

      if (titleEl) titleEl.textContent = data.title;
      if (metaEl) metaEl.textContent = data.meta;
      if (contextEl) contextEl.textContent = data.context;
      if (archEl) archEl.textContent = data.architecture;
      if (archSlotEl) archSlotEl.textContent = data.architectureSlot;
      if (outcomeEl) outcomeEl.textContent = data.outcome;
      if (repoLinkEl) repoLinkEl.href = data.repoUrl;
      if (discussLinkEl) {
        discussLinkEl.href =
          "./draft-contact.html?intent=consulting&project=" +
          encodeURIComponent(slug);
      }

      if (highlightsEl) {
        highlightsEl.innerHTML = "";
        for (var i = 0; i < data.highlights.length; i += 1) {
          var li = document.createElement("li");
          li.textContent = data.highlights[i];
          highlightsEl.appendChild(li);
        }
      }

      updateHash(slug);
      if (typeof dialog.showModal === "function") {
        if (!dialog.open) dialog.showModal();
      } else {
        dialog.setAttribute("open", "");
      }
    }

    function closeCaseStudy() {
      if (typeof dialog.close === "function" && dialog.open) {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
      }
      updateHash("");
    }

    var triggers = document.querySelectorAll("[data-open-case]");
    for (var m = 0; m < triggers.length; m += 1) {
      (function (trigger) {
        trigger.addEventListener("click", function () {
          openCaseStudy(trigger.getAttribute("data-open-case"));
        });
      })(triggers[m]);
    }

    if (closeBtn) {
      closeBtn.addEventListener("click", closeCaseStudy);
    }

    dialog.addEventListener("cancel", function () {
      updateHash("");
    });

    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) {
        closeCaseStudy();
      }
    });

    var initialSlug = window.location.hash.replace(/^#/, "");
    if (initialSlug && CASE_STUDIES[initialSlug]) {
      openCaseStudy(initialSlug);
    }
  }

  function initContactPage() {
    var tabs = document.querySelectorAll("[data-intent]");
    if (tabs.length === 0) return;

    var introEl = document.getElementById("intent-intro");
    var checklistEl = document.getElementById("intent-checklist");
    var previewEl = document.getElementById("template-preview");
    var mailtoEl = document.getElementById("mailto-intent-btn");
    var copyTemplateBtn = document.getElementById("copy-template-btn");
    var contextBanner = document.getElementById("project-context-banner");

    var params = new URLSearchParams(window.location.search);
    var requestedIntent = params.get("intent");
    var requestedProject = params.get("project");
    var activeIntent = CONTACT_INTENTS[requestedIntent]
      ? requestedIntent
      : "hiring";
    var currentTemplateText = "";

    if (contextBanner && requestedProject && CASE_STUDIES[requestedProject]) {
      contextBanner.hidden = false;
      contextBanner.textContent =
        "Context pre-filled from project: " + CASE_STUDIES[requestedProject].title;
    }

    function renderIntent(intentKey) {
      var data = CONTACT_INTENTS[intentKey] || CONTACT_INTENTS.hiring;
      activeIntent = intentKey;

      for (var i = 0; i < tabs.length; i += 1) {
        var tab = tabs[i];
        tab.setAttribute(
          "aria-selected",
          String(tab.getAttribute("data-intent") === intentKey)
        );
      }

      if (introEl) introEl.textContent = data.intro;

      if (checklistEl) {
        checklistEl.innerHTML = "";
        for (var j = 0; j < data.checklist.length; j += 1) {
          var li = document.createElement("li");
          li.textContent = data.checklist[j];
          checklistEl.appendChild(li);
        }
      }

      var subject = data.subject;
      var body = data.body;
      if (
        intentKey === "consulting" &&
        requestedProject &&
        CASE_STUDIES[requestedProject]
      ) {
        var projectTitle = CASE_STUDIES[requestedProject].title;
        subject = "Project inquiry (similar to " + projectTitle + ")";
        body =
          "Hi Alikhan,\n\nI reviewed your case study \"" +
          projectTitle +
          "\" on alikhan-s.github.io and want to discuss a similar project.\n\n- Goal: [What we are building]\n- Timeline: [Target dates]\n- Context: [Existing stack or link]\n\nLet me know your availability for a quick chat.";
      }

      currentTemplateText = "Subject: " + subject + "\n\n" + body;
      if (previewEl) previewEl.textContent = currentTemplateText;
      if (mailtoEl) {
        mailtoEl.href =
          "mailto:serikalikhan870@gmail.com?subject=" +
          encodeURIComponent(subject) +
          "&body=" +
          encodeURIComponent(body);
      }
    }

    for (var k = 0; k < tabs.length; k += 1) {
      (function (tab) {
        tab.addEventListener("click", function () {
          renderIntent(tab.getAttribute("data-intent"));
        });
      })(tabs[k]);
    }

    if (copyTemplateBtn) {
      copyTemplateBtn.addEventListener("click", function () {
        copyText(currentTemplateText, copyTemplateBtn);
      });
    }

    renderIntent(activeIntent);
  }

  document.addEventListener("DOMContentLoaded", function () {
    initUxNotesToggle();
    initMobileNav();
    initCopyButtons();
    initProjectsPage();
    initContactPage();
  });
})();
