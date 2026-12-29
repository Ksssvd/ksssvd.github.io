(function () {
  var data = window.SITE_CONTENT;
  if (!data) return;

  // 默认中文；如果用户主动切过语言，记住选择
  var STORAGE_KEY = "personal_site_lang";
  var savedLang = null;
  try {
    savedLang = localStorage.getItem(STORAGE_KEY);
  } catch (e) {}

  var state = {
    lang: savedLang === "en" ? "en" : "zh",
    filter: "all",
    playing: false,
    copied: false,
  };

  function t(obj) {
    if (typeof obj === "string") return obj;
    if (!obj) return "";
    return obj[state.lang] || obj.zh || "";
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return "0:00";
    var m = Math.floor(sec / 60);
    var s = Math.floor(sec % 60);
    return m + ":" + (s < 10 ? "0" + s : s);
  }

  function getTodayFormatted() {
    var d = new Date();
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return y + "/" + m + "/" + day;
  }

  function socialSvg(platform) {
    switch (platform) {
      case "x":
        return '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>';
      case "xiaohongshu":
        return '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="3.5"/><path d="M8 9.5h8M8 13.5h5"/></svg>';
      case "wechat_mp":
        return '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 16.5c-3.6 0-6.5-2.4-6.5-5.3S5.9 6 9.5 6s6.5 2.4 6.5 5.2c0 1.2-.5 2.3-1.4 3.2l.8 2.4-2.5-.9c-1 .4-2.2.6-3.4.6z"/><path d="M15.8 11.4c2.8.3 5 2.1 5 4.4 0 1-.4 1.9-1.1 2.6l.6 1.9-2-.7c-.8.3-1.6.4-2.5.4-2.1 0-3.9-.9-4.7-2.2"/></svg>';
      default:
        return '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><polygon points="10 9.5 15.5 12 10 14.5 10 9.5" fill="currentColor" stroke="none"/></svg>';
    }
  }

  function playIconSvg(playing) {
    if (playing) {
      return '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
    }
    return '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="7 5 19 12 7 19 7 5"/></svg>';
  }

  // Parse standard [mm:ss.xx] LRC lyrics
  function parseLrc(lrcText) {
    if (!lrcText) return [];
    var lines = lrcText.split(/\r?\n/);
    var result = [];
    var re = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;
    lines.forEach(function (raw) {
      var matches = [];
      var m;
      re.lastIndex = 0;
      while ((m = re.exec(raw)) !== null) {
        var min = parseInt(m[1], 10);
        var sec = parseInt(m[2], 10);
        var msStr = m[3] || "0";
        var frac = parseInt(msStr, 10) / Math.pow(10, msStr.length);
        matches.push(min * 60 + sec + frac);
      }
      var text = raw.replace(re, "").trim();
      if (matches.length && text) {
        matches.forEach(function (time) {
          result.push({ time: time, text: text });
        });
      }
    });
    result.sort(function (a, b) {
      return a.time - b.time;
    });
    return result;
  }

  var parsedLyrics = parseLrc(data.music.lrc);
  var lastDisplayedHeadline = "";

  function getLyricAt(sec) {
    if (!parsedLyrics.length) return "";
    var active = "";
    for (var i = 0; i < parsedLyrics.length; i++) {
      if (sec + 0.15 >= parsedLyrics[i].time) {
        active = parsedLyrics[i].text;
      } else {
        break;
      }
    }
    return active;
  }

  // Audio player (default OFF; only plays after explicit user click)
  var audio = new Audio();
  audio.src = data.music.src;
  audio.loop = true;
  audio.preload = "metadata";

  var audioEls = {
    card: null,
    pill: null,
    label: null,
    title: null,
    artist: null,
    fill: null,
    cur: null,
    dur: null,
  };

  function setMusicHeadline(nextText) {
    if (!audioEls.title) return;
    if (nextText === lastDisplayedHeadline) return;
    if (!lastDisplayedHeadline) {
      lastDisplayedHeadline = nextText;
      audioEls.title.textContent = nextText;
      return;
    }
    lastDisplayedHeadline = nextText;
    audioEls.title.classList.add("is-changing");
    setTimeout(function () {
      if (!audioEls.title) return;
      audioEls.title.textContent = nextText;
      audioEls.title.classList.remove("is-changing");
    }, 110);
  }

  function syncAudioUi() {
    if (!audioEls.card) return;
    audioEls.card.classList.toggle("is-playing", state.playing);
    audioEls.card.setAttribute("aria-pressed", state.playing ? "true" : "false");
    if (audioEls.pill) audioEls.pill.innerHTML = playIconSvg(state.playing);
    if (audioEls.label) {
      audioEls.label.textContent = state.playing
        ? t(data.music.labelPlaying)
        : t(data.music.labelIdle);
    }

    var dur = audio.duration || 0;
    var cur = audio.currentTime || 0;

    if (state.playing) {
      var lyric = getLyricAt(cur);
      var displayLine = lyric || t(data.music.title);
      setMusicHeadline(displayLine);
      if (audioEls.artist) {
        audioEls.artist.textContent =
          t(data.music.title) + " · " + t(data.music.artist);
      }
    } else {
      setMusicHeadline(t(data.music.title));
      if (audioEls.artist) {
        audioEls.artist.textContent = t(data.music.artist);
      }
    }

    if (audioEls.fill) {
      var pct = dur > 0 ? Math.min(100, (cur / dur) * 100) : 0;
      audioEls.fill.style.width = pct + "%";
    }
    if (audioEls.cur) audioEls.cur.textContent = formatTime(cur);
    if (audioEls.dur) audioEls.dur.textContent = dur > 0 ? formatTime(dur) : "3:18";
  }

  function toggleMusic() {
    if (state.playing) {
      audio.pause();
      state.playing = false;
      syncAudioUi();
    } else {
      var p = audio.play();
      if (p && typeof p.then === "function") {
        p.then(function () {
          state.playing = true;
          syncAudioUi();
        }).catch(function () {
          state.playing = false;
          syncAudioUi();
        });
      } else {
        state.playing = true;
        syncAudioUi();
      }
    }
  }

  audio.addEventListener("timeupdate", syncAudioUi);
  audio.addEventListener("loadedmetadata", syncAudioUi);

  function copyWechatId(text) {
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(function () {
        fallbackCopy(text);
      });
    } else {
      fallbackCopy(text);
    }
    state.copied = true;
    var btn = document.getElementById("wechat-copy-btn");
    if (btn) {
      btn.textContent = t(data.wechatSection.copiedText) + " · " + text;
    }
    setTimeout(function () {
      state.copied = false;
      var b = document.getElementById("wechat-copy-btn");
      if (b) b.textContent = t(data.wechatSection.copyBtnText) + " · " + text;
    }, 2000);
  }

  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
    } catch (e) {}
    document.body.removeChild(ta);
  }

  function renderWorksGrid() {
    var grid = document.getElementById("works-grid");
    if (!grid) return;

    var items = data.worksSection.items.filter(function (item) {
      return state.filter === "all" || item.type === state.filter;
    });

    grid.innerHTML = items
      .map(function (item) {
        var title = escapeHtml(t(item.title));
        var platform = escapeHtml(t(item.platform));
        var meta = escapeHtml(t(item.meta));
        var url = escapeHtml(item.url);

        if (item.cover) {
          return (
            '<a class="work-card work-card--cover" href="' +
            url +
            '" target="_blank" rel="noopener noreferrer">' +
            '<img class="work-cover-img" src="' +
            escapeHtml(item.cover) +
            '" alt="' +
            title +
            '" loading="lazy" />' +
            '<div class="work-cover-scrim"></div>' +
            '<div class="work-top-bar">' +
            '<span class="work-badge">' +
            platform +
            "</span>" +
            '<span class="work-meta">' +
            meta +
            "</span>" +
            "</div>" +
            '<div class="work-bottom">' +
            '<h3 class="work-title">' +
            title +
            "</h3>" +
            '<span class="work-circle-btn" aria-hidden="true">↗</span>' +
            "</div>" +
            "</a>"
          );
        }

        var excerpt = escapeHtml(t(item.excerpt));
        return (
          '<a class="work-card work-card--article" href="' +
          url +
          '" target="_blank" rel="noopener noreferrer">' +
          '<div class="work-top-bar">' +
          '<span class="work-badge">' +
          platform +
          "</span>" +
          '<span class="work-meta">' +
          meta +
          "</span>" +
          "</div>" +
          '<div class="work-body">' +
          '<h3 class="work-title">' +
          title +
          "</h3>" +
          (excerpt ? '<p class="work-excerpt">' + excerpt + "</p>" : "") +
          "</div>" +
          '<div class="work-bottom">' +
          '<span class="work-read-more">' +
          (state.lang === "zh" ? "前往阅读" : "Read article") +
          "</span>" +
          '<span class="work-circle-btn" aria-hidden="true">↗</span>' +
          "</div>" +
          "</a>"
        );
      })
      .join("");
  }

  // 点击公众号：弹出二维码；点空白处、关闭按钮或按 Esc 关闭
  function openQr(platform) {
    var item = data.socialSection.items.filter(function (i) {
      return i.platform === platform;
    })[0];
    var dlg = document.getElementById("qr-dialog");
    if (!item || !dlg) return;
    document.getElementById("qr-dialog-title").textContent = t(item.name);
    document.getElementById("qr-dialog-hint").textContent = t(item.qrHint);
    var img = document.getElementById("qr-dialog-img");
    img.src = item.qr;
    img.alt = t(item.name);
    document
      .getElementById("qr-dialog-close")
      .setAttribute("aria-label", state.lang === "zh" ? "关闭" : "Close");
    dlg.showModal();
  }
  document.getElementById("social-list").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-qr]");
    if (btn) openQr(btn.getAttribute("data-qr"));
  });
  document.getElementById("qr-dialog").addEventListener("click", function (e) {
    if (e.target === this || e.target.closest("#qr-dialog-close")) this.close();
  });

  function render() {
    document.documentElement.lang = state.lang === "zh" ? "zh-CN" : "en";
    document.title = t(data.site.title);

    var langBtn = document.getElementById("lang-toggle");
    if (langBtn) {
      langBtn.textContent = state.lang === "zh" ? "EN" : "中文";
      langBtn.setAttribute(
        "aria-label",
        state.lang === "zh" ? "Switch to English" : "切换为中文"
      );
    }

    // Hero
    document.getElementById("hero-title").textContent = t(data.hero.headline);
    document.getElementById("hero-date").textContent = data.hero.showDate
      ? getTodayFormatted()
      : "";
    document.getElementById("hero-status-text").textContent = t(data.hero.status);

    // Profile
    var avatarEl = document.getElementById("profile-avatar");
    avatarEl.src = data.profile.avatar;
    avatarEl.alt = t(data.profile.name);
    document.getElementById("profile-name").textContent = t(data.profile.name);
    document.getElementById("profile-subtitle").textContent = t(
      data.profile.subtitle
    );
    var lines = data.profile.lines[state.lang] || data.profile.lines.zh;
    document.getElementById("profile-lines").innerHTML = lines
      .map(function (line) {
        return "<li>" + escapeHtml(line) + "</li>";
      })
      .join("");

    // Music text
    syncAudioUi();

    // Projects
    document.getElementById("projects-title").textContent = t(
      data.projectsSection.title
    );
    document.getElementById("projects-list").innerHTML =
      data.projectsSection.items
        .map(function (proj) {
          if (proj.group) {
            return (
              '<h3 class="project-group">' + escapeHtml(t(proj.group)) + "</h3>"
            );
          }
          var bg = proj.accent || "#27272a";
          var iconHtml = proj.icon
            ? '<img class="project-icon-img" src="' +
              escapeHtml(proj.icon) +
              '" alt="" />'
            : '<span class="project-icon" style="background:linear-gradient(135deg,' +
              escapeHtml(bg) +
              '33, #141416); border-color:' +
              escapeHtml(bg) +
              '55;">' +
              escapeHtml(proj.badge || "•") +
              "</span>";
          return (
            '<a class="project-item" href="' +
            escapeHtml(proj.url) +
            '" target="_blank" rel="noopener noreferrer">' +
            iconHtml +
            '<span class="project-text">' +
            '<span class="project-name">' +
            escapeHtml(t(proj.name)) +
            "</span>" +
            '<span class="project-desc">' +
            escapeHtml(t(proj.desc)) +
            "</span>" +
            "</span>" +
            '<span class="item-arrow" aria-hidden="true">↗</span>' +
            "</a>"
          );
        })
        .join("");

    // Social
    document.getElementById("social-title").textContent = t(
      data.socialSection.title
    );
    document.getElementById("social-desc").textContent = t(
      data.socialSection.desc
    );
    document.getElementById("social-list").innerHTML = data.socialSection.items
      .map(function (item) {
        var iconHtml = item.icon
          ? '<img class="social-icon-img" src="' +
            escapeHtml(item.icon) +
            '" alt="' +
            escapeHtml(t(item.name)) +
            '" loading="lazy" />'
          : '<span class="social-icon">' + socialSvg(item.platform) + "</span>";
        var openTag = item.qr
          ? '<button type="button" class="social-item" data-qr="' +
            escapeHtml(item.platform) +
            '">'
          : '<a class="social-item" href="' +
            escapeHtml(item.url) +
            '" target="_blank" rel="noopener noreferrer">';
        return (
          openTag +
          iconHtml +
          '<span class="social-info">' +
          '<span class="social-name">' +
          escapeHtml(t(item.name)) +
          "</span>" +
          '<span class="social-note">' +
          escapeHtml(t(item.note)) +
          "</span>" +
          "</span>" +
          (item.qr ? "</button>" : "</a>")
        );
      })
      .join("");

    // WeChat QR
    document.getElementById("wechat-title").textContent = t(
      data.wechatSection.title
    );
    document.getElementById("wechat-desc").textContent = t(
      data.wechatSection.desc
    );
    var qrImg = document.getElementById("wechat-qr-img");
    qrImg.src = data.wechatSection.qrImage;
    qrImg.alt = t(data.wechatSection.title);
    document.getElementById("wechat-qr-hint").textContent = t(
      data.wechatSection.qrHint
    );

    var copyBtn = document.getElementById("wechat-copy-btn");
    if (data.wechatSection.wechatId) {
      copyBtn.style.display = "inline-flex";
      copyBtn.textContent =
        t(data.wechatSection.copyBtnText) + " · " + data.wechatSection.wechatId;
    } else {
      copyBtn.style.display = "none";
    }

    // Works Section
    document.getElementById("works-title").textContent = t(
      data.worksSection.title
    );
    document.getElementById("works-subtitle").textContent = t(
      data.worksSection.subtitle
    );

    var filterBox = document.getElementById("works-filters");
    filterBox.innerHTML = data.worksSection.filters
      .map(function (f) {
        var active = f.key === state.filter ? " is-active" : "";
        return (
          '<button type="button" class="filter-pill' +
          active +
          '" data-filter="' +
          escapeHtml(f.key) +
          '">' +
          escapeHtml(t(f.label)) +
          "</button>"
        );
      })
      .join("");

    filterBox.querySelectorAll(".filter-pill").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.filter = btn.getAttribute("data-filter");
        filterBox.querySelectorAll(".filter-pill").forEach(function (b) {
          b.classList.toggle(
            "is-active",
            b.getAttribute("data-filter") === state.filter
          );
        });
        renderWorksGrid();
      });
    });

    renderWorksGrid();

    // Footer
    document.getElementById("site-footer").textContent = t(data.site.footer);
  }

  function init() {
    audioEls.card = document.getElementById("music-card");
    audioEls.pill = document.getElementById("music-play-pill");
    audioEls.label = document.getElementById("music-label");
    audioEls.title = document.getElementById("music-title");
    audioEls.artist = document.getElementById("music-artist");
    audioEls.fill = document.getElementById("music-progress-fill");
    audioEls.cur = document.getElementById("music-cur");
    audioEls.dur = document.getElementById("music-dur");

    document
      .getElementById("lang-toggle")
      .addEventListener("click", function () {
        state.lang = state.lang === "zh" ? "en" : "zh";
        try {
          localStorage.setItem(STORAGE_KEY, state.lang);
        } catch (e) {}
        render();
      });

    audioEls.card.addEventListener("click", function (e) {
      if (e.target.closest("#music-progress")) return;
      toggleMusic();
    });

    audioEls.card.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggleMusic();
      }
    });

    document
      .getElementById("music-progress")
      .addEventListener("click", function (e) {
        e.stopPropagation();
        if (!audio.duration) return;
        var rect = this.getBoundingClientRect();
        var ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        audio.currentTime = ratio * audio.duration;
        syncAudioUi();
      });

    document
      .getElementById("wechat-copy-btn")
      .addEventListener("click", function () {
        copyWechatId(data.wechatSection.wechatId);
      });

    render();

    // Scroll reveal for cards
    var reveals = document.querySelectorAll(".reveal");
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              io.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.08 }
      );
      reveals.forEach(function (el) {
        io.observe(el);
      });
    } else {
      reveals.forEach(function (el) {
        el.classList.add("is-visible");
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
