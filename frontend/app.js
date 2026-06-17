var API_BASE = "/api";

var showCreatePanelBtn = document.querySelector("#showCreatePanelBtn");
var closeCreatePanelBtn = document.querySelector("#closeCreatePanelBtn");
var createPanel = document.querySelector("#createPanel");
var requestForm = document.querySelector("#requestForm");
var tableBody = document.querySelector("#requestTableBody");
var statusFilter = document.querySelector("#statusFilter");
var refreshButton = document.querySelector("#refreshButton");
var toast = document.querySelector("#toast");
var detailCard = document.querySelector("#detailCard");
var detailContent = document.querySelector("#detailContent");
var closeDetailBtn = document.querySelector("#closeDetailBtn");

var STATUS_TEXT = { pending: "待审批", approved: "已通过", rejected: "已拒绝" };
var BADGE_CLASS = { pending: "badge-pending", approved: "badge-approved", rejected: "badge-rejected" };

// ===== Toast =====
function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add("show");
  setTimeout(function () { toast.classList.remove("show"); }, 2000);
}

// ===== API helper =====
function api(url, opts) {
  opts = opts || {};
  var headers = { "Content-Type": "application/json" };
  if (opts.headers) {
    Object.keys(opts.headers).forEach(function (k) { headers[k] = opts.headers[k]; });
  }
  return fetch(url, {
    method: opts.method || "GET",
    headers: headers,
    body: opts.body,
  }).then(function (res) {
    if (!res.ok) {
      return res.json().catch(function () { return { message: "请求失败" }; }).then(function (e) {
        throw new Error(e.message || "请求失败");
      });
    }
    if (res.status === 204) return null;
    return res.json();
  });
}

// ===== Stats =====
function loadStats() {
  api(API_BASE + "/stats").then(function (s) {
    document.querySelector("#totalCount").textContent = s.total;
    document.querySelector("#pendingCount").textContent = s.pending;
    document.querySelector("#approvedCount").textContent = s.approved;
    document.querySelector("#rejectedCount").textContent = s.rejected;
  }).catch(function (e) { showToast(e.message); });
}

// ===== Table =====
function loadRequests() {
  var status = statusFilter.value;
  var url = status ? API_BASE + "/requests?status=" + status : API_BASE + "/requests";

  api(url).then(function (data) {
    tableBody.innerHTML = "";
    if (!data.length) {
      tableBody.innerHTML =
        '<tr><td colspan="7" class="empty-state">' +
        '<div class="empty-icon">📦</div>' +
        '<p>暂无申请记录</p>' +
        '</td></tr>';
      return;
    }

    data.forEach(function (r) {
      var tr = document.createElement("tr");
      tr.innerHTML =
        '<td style="font-weight:600;color:var(--slate-500)">#' + r.id + '</td>' +
        '<td>' + r.applicant + '</td>' +
        '<td>' + r.resource_type + '</td>' +
        '<td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="' + r.specification + '">' + r.specification + '</td>' +
        '<td>' + r.duration_days + '天</td>' +
        '<td><span class="badge ' + BADGE_CLASS[r.status] + '">' + STATUS_TEXT[r.status] + '</span></td>' +
        '<td><div class="row-actions">' +
          '<button data-action="detail" data-id="' + r.id + '" class="row-btn">详情</button>' +
          '<button data-action="approved" data-id="' + r.id + '" class="row-btn approve">通过</button>' +
          '<button data-action="rejected" data-id="' + r.id + '" class="row-btn reject">拒绝</button>' +
          '<button data-action="pending" data-id="' + r.id + '" class="row-btn">重置</button>' +
          '<button data-action="delete" data-id="' + r.id + '" class="row-btn danger">删除</button>' +
        '</div></td>';
      tableBody.appendChild(tr);
    });
  }).catch(function (e) { showToast(e.message); });
}

function refreshPage() {
  loadStats();
  loadRequests();
}

// ===== Create Panel toggle =====
showCreatePanelBtn.addEventListener("click", function () {
  createPanel.style.display = "block";
  createPanel.scrollIntoView({ behavior: "smooth", block: "start" });
});

closeCreatePanelBtn.addEventListener("click", function () {
  createPanel.style.display = "none";
});

// ===== Submit form =====
requestForm.addEventListener("submit", function (e) {
  e.preventDefault();
  var fd = new FormData(requestForm);
  var payload = {};
  fd.forEach(function (v, k) { payload[k] = v; });
  payload.duration_days = Number(payload.duration_days);

  api(API_BASE + "/requests", { method: "POST", body: JSON.stringify(payload) })
    .then(function () {
      requestForm.reset();
      document.querySelector("#durationDays").value = 7;
      showToast("✓  申请已提交");
      refreshPage();
    })
    .catch(function (err) { showToast(err.message); });
});

// ===== Table row actions =====
tableBody.addEventListener("click", function (e) {
  var btn = e.target.closest("button");
  if (!btn) return;

  var id = btn.dataset.id;
  var action = btn.dataset.action;

  if (action === "detail") {
    api(API_BASE + "/requests/" + id).then(function (item) {
      detailContent.innerHTML =
        '<div class="detail-item"><div class="dt-label">申请 ID</div><div class="dt-value">#' + item.id + '</div></div>' +
        '<div class="detail-item"><div class="dt-label">申请人</div><div class="dt-value">' + item.applicant + '</div></div>' +
        '<div class="detail-item"><div class="dt-label">资源类型</div><div class="dt-value">' + item.resource_type + '</div></div>' +
        '<div class="detail-item"><div class="dt-label">资源规格</div><div class="dt-value">' + item.specification + '</div></div>' +
        '<div class="detail-item"><div class="dt-label">使用天数</div><div class="dt-value">' + item.duration_days + ' 天</div></div>' +
        '<div class="detail-item"><div class="dt-label">审批状态</div><div class="dt-value"><span class="badge ' + BADGE_CLASS[item.status] + '">' + STATUS_TEXT[item.status] + '</span></div></div>' +
        '<div class="detail-item full"><div class="dt-label">申请用途</div><div class="dt-value">' + item.purpose + '</div></div>' +
        '<div class="detail-item"><div class="dt-label">创建时间</div><div class="dt-value">' + item.created_at + '</div></div>';
      detailCard.style.display = "block";
      detailCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }).catch(function (err) { showToast(err.message); });
    return;
  }

  if (action === "delete") {
    if (!confirm("确认删除申请 #" + id + "？此操作不可撤销。")) return;
    api(API_BASE + "/requests/" + id, { method: "DELETE" })
      .then(function () {
        detailCard.style.display = "none";
        showToast("✓  申请 #" + id + " 已删除");
        refreshPage();
      })
      .catch(function (err) { showToast(err.message); });
    return;
  }

  // approve / reject / reset
  api(API_BASE + "/requests/" + id + "/status", {
    method: "PUT",
    body: JSON.stringify({ status: action }),
  })
    .then(function () {
      showToast("✓  状态已更新：" + STATUS_TEXT[action]);
      refreshPage();
    })
    .catch(function (err) { showToast(err.message); });
});

// ===== Detail panel close =====
closeDetailBtn.addEventListener("click", function () {
  detailCard.style.display = "none";
});

// ===== Filter & Refresh =====
statusFilter.addEventListener("change", function () { loadRequests(); });
refreshButton.addEventListener("click", function () {
  refreshPage();
  showToast("✓  数据已刷新");
});

// ===== Init =====
refreshPage();
