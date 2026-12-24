/* Affiliate brand names used for GA4 affiliate_click / lead_cta_click reporting.
   Pages carry the same map inline; this copy keeps the names in one place for the retired chat script.
   Link clicks themselves are tracked by each page's delegated listener, which sends partner_domain. */
var FCA_AFFILIATE_BRANDS = {
  "titancasket.com": "Titan Casket",
  "amazon.com": "Amazon",
  "cremationclub.sjv.io": "Cremation Club",
  "everyday-life.sjv.io": "Everyday Life Insurance",
  "trustandwill.sjv.io": "Trust & Will",
  "uslegalforms.sjv.io": "US Legal Forms",
  "partingstone.sjv.io": "Parting Stone"
};

/* ============================================================
   Chat Frontend — AI Funeral Cost Expert
   Handles conversation, typing indicator, linkify, and UI
   ============================================================ */

var chatWindow = document.getElementById("chatWindow");
var chatForm = document.getElementById("chatForm");
var userInput = document.getElementById("userInput");
var chatSendBtn = document.getElementById("chatSendBtn");

/* ----------------------------------------------------------
   Mobile keyboard-aware chat shell (2026-12-11)
   On phones (<= 768px) tapping the box turns the chat into a full-height
   panel sized to the visible area above the keyboard (visualViewport),
   with the messages scrolling above a pinned input bar. Desktop is untouched.
   ---------------------------------------------------------- */
var mobileMQ = window.matchMedia ? window.matchMedia("(max-width: 768px)") : { matches: false };
var rootEl = document.documentElement;
var chatShell = document.getElementById("chatShell");
var chatShellDone = document.getElementById("chatShellDone");
var lastUserRow = null;
var stickToBottom = true;
var suppressChatMode = false;

function isMobileChat() {
  return !!(mobileMQ.matches && chatShell && chatWindow);
}

function inChatMode() {
  return document.body.classList.contains("chat-mode");
}

function scrollChatToBottom() {
  if (!chatWindow) return;
  chatWindow.scrollTop = chatWindow.scrollHeight;
  stickToBottom = true;
}

function syncViewportVars() {
  if (!mobileMQ.matches) {
    rootEl.style.removeProperty("--app-height");
    rootEl.style.removeProperty("--app-top");
    return;
  }
  var vv = window.visualViewport;
  var h = vv ? vv.height : window.innerHeight;
  var top = vv ? vv.offsetTop : 0;
  rootEl.style.setProperty("--app-height", Math.round(h) + "px");
  rootEl.style.setProperty("--app-top", Math.round(top) + "px");
}

function settleChat() {
  syncViewportVars();
  if (inChatMode() && stickToBottom && conversation.length) scrollChatToBottom();
}

var chatHistoryPushed = false;
var ignoreNextPopstate = false;

function pushChatHistory() {
  if (chatHistoryPushed || !window.history || !history.pushState) return;
  try {
    if (history.state && history.state.mobileChatOpen) { chatHistoryPushed = true; return; }
    history.pushState({ mobileChatOpen: true }, "", location.href);
    chatHistoryPushed = true;
  } catch (e) {}
}

/* Remove our synthetic history entry when the panel closes by a button (not by Back). */
function popChatHistory() {
  if (!chatHistoryPushed) return;
  chatHistoryPushed = false;
  if (history.state && history.state.mobileChatOpen) {
    ignoreNextPopstate = true;
    history.back();
  }
}

function returnToGuide() {
  if (chatWindow && chatWindow.scrollIntoView) chatWindow.scrollIntoView({ block: "start" });
}

function enterChatMode() {
  if (!isMobileChat() || inChatMode()) return;
  pushChatHistory();
  syncViewportVars();
  document.body.classList.add("chat-mode");
  rootEl.classList.add("chat-mode");
  settleChat();
  setTimeout(settleChat, 120);
  setTimeout(settleChat, 300);
}

function exitChatMode() {
  document.body.classList.remove("chat-mode");
  rootEl.classList.remove("chat-mode");
}

/* After an assistant reply: show the visitor's message and the start of the reply.
   If both fit in the panel, sit at the bottom; if the reply is long, keep its start in view. */
function revealReply(row) {
  var win = chatWindow;
  var winTop = win.getBoundingClientRect().top;
  function topOf(el) { return el.getBoundingClientRect().top - winTop + win.scrollTop; }
  var replyBottom = row.getBoundingClientRect().bottom - winTop + win.scrollTop;
  var anchor = (lastUserRow && lastUserRow.offsetHeight <= win.clientHeight * 0.35) ? lastUserRow : row;
  var start = topOf(anchor);
  if (replyBottom - start <= win.clientHeight) {
    scrollChatToBottom();
  } else {
    win.scrollTop = Math.max(0, start - 8);
    stickToBottom = false;
  }
}

if (chatWindow) {
  chatWindow.addEventListener("scroll", function () {
    stickToBottom = chatWindow.scrollHeight - chatWindow.scrollTop - chatWindow.clientHeight < 48;
  }, { passive: true });
  if (window.ResizeObserver) {
    new ResizeObserver(function () {
      if (inChatMode() && stickToBottom && conversation.length) scrollChatToBottom();
    }).observe(chatWindow);
  }
}

function onViewportChange() {
  settleChat();
}
if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", onViewportChange);
  window.visualViewport.addEventListener("scroll", onViewportChange);
}
window.addEventListener("resize", onViewportChange);
window.addEventListener("orientationchange", function () { setTimeout(onViewportChange, 250); });
if (mobileMQ.addEventListener) {
  mobileMQ.addEventListener("change", function () {
    if (!mobileMQ.matches && inChatMode()) { exitChatMode(); popChatHistory(); }
    syncViewportVars();
  });
}
syncViewportVars();
if (userInput && mobileMQ.matches) userInput.setAttribute("placeholder", "Type your question here...");

if (chatShellDone) {
  chatShellDone.addEventListener("click", function () {
    if (userInput) userInput.blur();
    var wasOpen = inChatMode();
    exitChatMode();
    if (wasOpen) popChatHistory();
    returnToGuide();
  });
}

/* Phone/browser Back button while the mobile chat panel is open: close the panel, stay on chat.html. */
window.addEventListener("popstate", function () {
  if (ignoreNextPopstate) {
    ignoreNextPopstate = false;
    if (inChatMode()) { chatHistoryPushed = false; pushChatHistory(); } /* reopened before the pop landed */
    return;
  }
  if (inChatMode()) {
    chatHistoryPushed = false;
    if (userInput) userInput.blur();
    exitChatMode();
    returnToGuide();
  } else {
    chatHistoryPushed = false;
  }
});

if (userInput) {
  userInput.addEventListener("focus", function () {
    if (suppressChatMode || !isMobileChat()) return;
    enterChatMode();
    setTimeout(settleChat, 120);
    setTimeout(settleChat, 300);
  });
}

/* Keep the keyboard open when tapping Send on a phone (the button must not steal focus). */
if (chatSendBtn) {
  chatSendBtn.addEventListener("mousedown", function (e) {
    if (isMobileChat()) e.preventDefault();
  });
}

/* The system prompt now lives server-side in
   netlify/functions/chat-config.mjs. Only user/assistant turns are kept here. */
var conversation = [];

var DISCLOSURE_HTML =
  '<p class="chat-disclosure" style="font-size:.8rem;color:#666;margin-top:.5rem;border-top:1px solid #eee;padding-top:.4rem">The site may earn a commission from some links, at no extra cost to you. ' +
  '<a href="/affiliate-disclosure.html">Read our disclosure</a></p>';

/* Maximum conversation messages to send (excluding system prompt) */
var MAX_FRONTEND_MESSAGES = 20;
/* Keep in sync with MAX_MESSAGE_CHARS in netlify/functions/ai-chat.mjs */
var MAX_MESSAGE_CHARS = 8000;

var AUDIT_PROMPT =
  "Please check this funeral home quote or General Price List.\n\n" +
  "I have removed names of the deceased, the family, and any account numbers.\n\n" +
  "State (if known): \n" +
  "Service type (if known): traditional burial / viewing + cremation / direct cremation / other:\n\n" +
  "Paste the itemized quote, email estimate, or GPL text below this line:\n\n";

/* ----------------------------------------------------------
   Linkify — handles plain URLs and markdown-style [text](url)
   ---------------------------------------------------------- */

function isAffiliateUrl(url) {
  try {
    var decoded = String(url).replace(/&amp;/g, "&").replace(/&quot;/g, '"');
    var u = new URL(decoded);
    var host = u.hostname.replace(/^www\./, "").toLowerCase();
    var q = u.search || "";
    if (/(^|\.)(sjv\.io|onepath\.io)$/.test(host)) return true;
    if (/(^|\.)amazon\.com$/.test(host) && /[?&]tag=/.test(q)) return true;
    if (/[?&]rfsn=/.test(q)) return true;
    if (host === "lawdepot.com" && /[?&]pid=/.test(q)) return true;
    if (host === "pulvisurns.com" && /[?&]ref=/.test(q)) return true;
    return false;
  } catch (e) {
    return false;
  }
}

function linkRel(url) {
  var tokens = ["nofollow", "noopener", "noreferrer"];
  if (isAffiliateUrl(url) && tokens.indexOf("sponsored") === -1) tokens.unshift("sponsored");
  return tokens.join(" ");
}

function linkify(text) {
  if (!text) return "";

  // First, escape HTML to prevent XSS
  var escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  // Handle markdown-style links: [text](url)
  escaped = escaped.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, function (match, linkText, url) {
    var safeUrl = url.replace(/"/g, "&quot;");
    return '<a href="' + safeUrl + '" target="_blank" rel="' + linkRel(safeUrl) + '">' + linkText + '</a>';
  });

  // Handle markdown bold: **text**
  escaped = escaped.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

  // Handle remaining plain URLs (not already in an href)
  escaped = escaped.replace(/(^|[^"=])(https?:\/\/[^\s<]+)/g, function (match, prefix, url) {
    var safeUrl = url.replace(/"/g, "&quot;");
    // Clean trailing punctuation that's likely not part of the URL
    var cleanUrl = safeUrl.replace(/[.,;:!?)]+$/, "");
    var trailing = safeUrl.slice(cleanUrl.length);
    return prefix + '<a href="' + cleanUrl + '" target="_blank" rel="' + linkRel(cleanUrl) + '">' + cleanUrl + '</a>' + trailing;
  });

  // Convert newlines to <br> for proper display
  escaped = escaped.replace(/\n/g, "<br>");

  return escaped;
}

/* ----------------------------------------------------------
   Append a message bubble to the chat window
   ---------------------------------------------------------- */

function appendMessage(role, text, showDisclosure) {
  if (!chatWindow) return;
  var row = document.createElement("div");
  row.className = "message-row " + (role === "user" ? "user" : "assistant");

  var bubble = document.createElement("div");
  bubble.className = "message-bubble";
  bubble.innerHTML = linkify(text) + (role !== "user" && showDisclosure ? DISCLOSURE_HTML : "");

  row.appendChild(bubble);
  chatWindow.appendChild(row);
  if (role === "user") lastUserRow = row;
  if (isMobileChat()) {
    if (role === "user") {
      scrollChatToBottom();
    } else if (lastUserRow) {
      revealReply(row);
    } else {
      chatWindow.scrollTop = 0; /* greeting: show it from the top */
      stickToBottom = false;
    }
  } else {
    chatWindow.scrollTop = chatWindow.scrollHeight;
  }
}

/* ----------------------------------------------------------
   Typing indicator — animated dots
   ---------------------------------------------------------- */

function showTypingIndicator() {
  if (!chatWindow) return null;

  var row = document.createElement("div");
  row.className = "message-row assistant";
  row.id = "typing-indicator-row";

  var bubble = document.createElement("div");
  bubble.className = "message-bubble typing-indicator";
  bubble.innerHTML =
    '<span class="typing-dots">' +
    '<span class="typing-dot"></span>' +
    '<span class="typing-dot"></span>' +
    '<span class="typing-dot"></span>' +
    '</span>';

  row.appendChild(bubble);
  chatWindow.appendChild(row);
  chatWindow.scrollTop = chatWindow.scrollHeight;
  stickToBottom = true;
  return row;
}

function removeTypingIndicator() {
  var indicator = document.getElementById("typing-indicator-row");
  if (indicator && indicator.parentNode) {
    indicator.parentNode.removeChild(indicator);
  }
}

/* ----------------------------------------------------------
   Manage conversation length on the frontend
   ---------------------------------------------------------- */

function getManagedConversation() {
  var systemMsgs = [];
  var otherMsgs = [];
  for (var i = 0; i < conversation.length; i++) {
    if (conversation[i].role === "system") {
      systemMsgs.push(conversation[i]);
    } else {
      otherMsgs.push(conversation[i]);
    }
  }
  // Trim to last MAX_FRONTEND_MESSAGES non-system messages
  if (otherMsgs.length > MAX_FRONTEND_MESSAGES) {
    otherMsgs = otherMsgs.slice(otherMsgs.length - MAX_FRONTEND_MESSAGES);
  }
  return systemMsgs.concat(otherMsgs);
}

/* ----------------------------------------------------------
   Send message to backend
   ---------------------------------------------------------- */

var isSending = false;

async function sendMessage(message) {
  if (typeof window.gtag === "function") {
    window.gtag("event", "chat_submit", {
      page_path: window.location.pathname,
      message_length: String(message || "").length
    });
  }
  if (isSending) return;
  isSending = true;

  // Disable input while sending
  if (chatSendBtn) chatSendBtn.disabled = true;
  /* On phones lock the box read-only (not disabled) so the keyboard stays open. */
  if (userInput) {
    if (mobileMQ.matches) userInput.readOnly = true;
    else userInput.disabled = true;
  }
  enterChatMode();

  appendMessage("user", message);
  conversation.push({ role: "user", content: message });

  var typingRow = showTypingIndicator();

  try {
    var response = await fetch("/api/ai-chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ messages: getManagedConversation() })
    });

    var data = await response.json();
    var reply = data.reply || "I'm sorry, I didn't receive a response. Please try again in a moment.";

    conversation.push({ role: "assistant", content: reply });

    removeTypingIndicator();
    appendMessage("assistant", reply, !!data.hasAffiliate);
  } catch (err) {
    removeTypingIndicator();
    appendMessage("assistant", "I ran into a technical issue reaching the AI service. Please try again shortly.");
    console.error("Chat error:", err);
  } finally {
    isSending = false;
    if (chatSendBtn) chatSendBtn.disabled = false;
    if (userInput) {
      userInput.disabled = false;
      userInput.readOnly = false;
      if (!mobileMQ.matches) userInput.focus();
    }
    if (chatWindow && !mobileMQ.matches) chatWindow.scrollTop = chatWindow.scrollHeight;
  }
}

/* ----------------------------------------------------------
   Starter question buttons
   ---------------------------------------------------------- */

function handleStarterQuestion(text) {
  if (!userInput || isSending) return;
  userInput.value = "";
  sendMessage(text);

  // Hide starter questions after first use
  var starterSection = document.getElementById("starter-questions");
  if (starterSection) {
    starterSection.style.display = "none";
  }
}

// Expose globally for onclick handlers in HTML
window.handleStarterQuestion = handleStarterQuestion;

var auditQuoteBtn = document.getElementById("auditQuoteBtn");
var chatCharCount = document.getElementById("chatCharCount");
if (!chatCharCount && chatForm && chatForm.parentNode) {
  chatCharCount = document.createElement("p");
  chatCharCount.id = "chatCharCount";
  chatCharCount.className = "chat-char-count";
  chatCharCount.setAttribute("aria-live", "polite");
  chatForm.parentNode.insertBefore(chatCharCount, chatForm.nextSibling);
}

function updateCharCount() {
  if (!chatCharCount || !userInput) return;
  var len = userInput.value.length;
  var left = MAX_MESSAGE_CHARS - len;
  if (len === 0) {
    chatCharCount.textContent = "";
    chatCharCount.className = "chat-char-count";
    return;
  }
  chatCharCount.textContent = len.toLocaleString() + " / " + MAX_MESSAGE_CHARS.toLocaleString() + " characters";
  chatCharCount.className = "chat-char-count";
  if (len > MAX_MESSAGE_CHARS) {
    chatCharCount.className = "chat-char-count chat-char-count--over";
    chatCharCount.textContent = "This is over the " + MAX_MESSAGE_CHARS.toLocaleString() + "-character limit. Please shorten the quote so the later line items are not cut off.";
  } else if (left <= 800) {
    chatCharCount.className = "chat-char-count chat-char-count--warn";
  }
}

function resizeInput() {
  if (!userInput) return;
  userInput.style.height = "auto";
  var cap = userInput.classList.contains("chat-input-expanded") ? 360 : 280;
  userInput.style.height = Math.min(userInput.scrollHeight, cap) + "px";
}

function handleAuditQuote() {
  if (!userInput || isSending) return;
  userInput.value = AUDIT_PROMPT;
  userInput.classList.add("chat-input-expanded");
  resizeInput();
  updateCharCount();
  userInput.focus();
  try {
    var pos = AUDIT_PROMPT.length;
    userInput.setSelectionRange(pos, pos);
  } catch (err) {}
  if (userInput.scrollIntoView && !inChatMode()) {
    userInput.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}

if (auditQuoteBtn) {
  auditQuoteBtn.addEventListener("click", handleAuditQuote);
}

/* ----------------------------------------------------------
   Prefill from a homepage starter link (chat.html?q=<key>).
   Only fixed, known prompts are used; nothing from the URL is
   inserted as text, and nothing is sent until the visitor
   presses Send.
   ---------------------------------------------------------- */

var PREFILL_PROMPTS = {
  "first-call": "What questions should I ask on my first call to a funeral home? Please give me a short list I can read from during the call.",
  "assistance": "What funeral payment assistance is available in my state? My state is: "
};

function applyPrefillFromUrl() {
  if (!userInput || isSending) return;
  var key = "";
  try {
    key = (new URLSearchParams(window.location.search).get("q") || "")
      .toLowerCase().replace(/[^a-z-]/g, "").slice(0, 24);
  } catch (err) {
    return;
  }
  if (!key) return;
  if (key === "quote") {
    handleAuditQuote();
    return;
  }
  if (!Object.prototype.hasOwnProperty.call(PREFILL_PROMPTS, key)) return;
  var text = PREFILL_PROMPTS[key];
  userInput.value = text;
  resizeInput();
  updateCharCount();
  userInput.focus();
  try {
    userInput.setSelectionRange(text.length, text.length);
  } catch (err) {}
  if (userInput.scrollIntoView && !inChatMode()) {
    userInput.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}

/* ----------------------------------------------------------
   Welcome message on page load
   ---------------------------------------------------------- */

function showWelcomeMessage() {
  if (!chatWindow) return;

  var welcomeText =
    "Hello, and thank you for reaching out. Whatever brought you here, you're welcome to take this at your own pace — there is no rush.\n\n" +
    "I'm an AI assistant (not a human and not a licensed professional) with broad knowledge of funeral and burial costs, the FTC Funeral Rule, veteran and Social Security benefits, cremation vs. burial tradeoffs, and how to avoid overpaying.\n\n" +
    "You can ask me anything — for example:\n" +
    "- \"My dad just passed, what do I do in the next few hours?\"\n" +
    "- \"We were quoted $9,000 and it feels high. What should I ask?\"\n" +
    "- \"What help exists when we can't afford a funeral?\"\n" +
    "- \"Is this preneed contract a good idea?\"\n\n" +
    "If you have a funeral home quote or General Price List, use the \"Check a Funeral Home Quote / GPL\" button above the box, paste the itemized text, and remove names first.\n\n" +
    "If you prefer, tap one of the suggested questions below, or just tell me a little about your situation in your own words.";

  appendMessage("assistant", welcomeText);
}

/* ----------------------------------------------------------
   Initialize chat form and events
   ---------------------------------------------------------- */

if (chatForm && userInput) {
  chatForm.addEventListener("submit", function (event) {
    event.preventDefault();
    var text = userInput.value.trim();
    if (!text || isSending) return;
    if (text.length > MAX_MESSAGE_CHARS) {
      updateCharCount();
      if (chatCharCount) {
        chatCharCount.className = "chat-char-count chat-char-count--over";
        chatCharCount.textContent = "This is over the " + MAX_MESSAGE_CHARS.toLocaleString() + "-character limit. Please shorten the quote so later line items are not cut off.";
      }
      userInput.focus();
      return;
    }
    userInput.value = "";
    userInput.classList.remove("chat-input-expanded");
    updateCharCount();
    if (mobileMQ.matches) resizeInput();

    // Hide starter questions on first message
    var starterSection = document.getElementById("starter-questions");
    if (starterSection) {
      starterSection.style.display = "none";
    }

    sendMessage(text);
  });

  userInput.addEventListener("keydown", function (event) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      chatForm.dispatchEvent(new Event("submit"));
    }
  });

  // Auto-resize textarea as user types
  userInput.addEventListener("input", function () {
    resizeInput();
    updateCharCount();
  });
}

/* ----------------------------------------------------------
   Show welcome message on page load
   ---------------------------------------------------------- */

if (chatWindow) {
  showWelcomeMessage();
}

suppressChatMode = true; /* a link's prefilled question must not open the full-screen panel on page load */
applyPrefillFromUrl();
suppressChatMode = false;
