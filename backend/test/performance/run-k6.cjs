const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { existsSync, mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { cpus, freemem, totalmem } = require('node:os');
const { join, resolve } = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');

const resourceLimit = 80;
const sampleInterval = 1000;
const projectRoot = resolve(__dirname, '..', '..', '..');
const reportPath = join(projectRoot, 'docs', 'testing', 'BAO_CAO_KIEM_THU_K6.md');
const summaryDirectory = join(projectRoot, 'backend', 'test-results', 'k6');

function metric(summary, name, field) {
  const data = summary?.metrics?.[name];
  const value = data?.values?.[field] ?? data?.[field] ?? (field === 'rate' ? data?.value : undefined);
  return Number.isFinite(value) ? value : null;
}

function insertTableRow(report, heading, row) {
  const headingIndex = report.indexOf(heading);
  if (headingIndex < 0) return null;
  const followingHeading = heading === '### 2.1. Các lượt chạy hoàn tất'
    ? report.indexOf('### 2.2. Các lượt bị gián đoạn hoặc không khởi chạy', headingIndex)
    : report.indexOf('## 3. Giải thích chi tiết từng chỉ số', headingIndex);
  if (followingHeading < 0) return null;
  const lineEnding = report.includes('\r\n') ? '\r\n' : '\n';
  const lines = report.split(/\r?\n/);
  const headingLine = lines.findIndex(line => line.trim() === heading);
  const tableHeader = lines.findIndex((line, index) => index > headingLine && line.startsWith('|---'));
  if (tableHeader < 0) return null;

  const rank = { Smoke: 0, Load: 1, Stress: 2, Spike: 3 };
  const rowType = line => line.split('|')[2]?.trim().split(/[ ,]/)[0];
  const newRank = rank[rowType(row)];
  if (newRank === undefined) return null;

  let insertAt = tableHeader + 1;
  while (insertAt < lines.length && lines[insertAt].startsWith('|')) {
    const existingRank = rank[rowType(lines[insertAt])];
    if (existingRank !== undefined && existingRank > newRank) break;
    insertAt++;
  }
  lines.splice(insertAt, 0, row);
  return lines.join(lineEnding);
}

function display(value, digits = 2) {
  return value === null ? '—' : Number(value).toFixed(digits);
}

function appendReport({ profile, loadVus, summaryPath, startedAt, finishedAt, startUsage, endUsage, stopped, note }) {
  let summary;
  if (summaryPath && existsSync(summaryPath)) {
    try { summary = JSON.parse(readFileSync(summaryPath, 'utf8')); } catch { /* Keep the watchdog record if k6 output is incomplete. */ }
  }

  const requests = metric(summary, 'http_reqs', 'count');
  const rps = metric(summary, 'http_reqs', 'rate');
  const avg = metric(summary, 'http_req_duration', 'avg');
  const p95 = metric(summary, 'http_req_duration', 'p(95)');
  const max = metric(summary, 'http_req_duration', 'max');
  const errors = metric(summary, 'http_req_failed', 'rate');
  const limited = metric(summary, 'rate_limited', 'rate');
  const dropped = metric(summary, 'dropped_iterations', 'count');
  const vus = metric(summary, 'vus_max', 'max') ?? (profile === 'load' ? Number(loadVus) : profile === 'smoke' ? 1 : 2);
  const durationMs = summary?.state?.testRunDurationMs ?? Math.max(0, finishedAt - startedAt);
  const duration = `${Math.max(0, Math.round(durationMs / 1000))} giây`;
  const timestamp = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(startedAt);
  const usage = stopped
    ? `${startUsage.cpu.toFixed(1)}% / ${startUsage.memory.toFixed(1)}% → ${endUsage.cpu.toFixed(1)}% / ${endUsage.memory.toFixed(1)}%`
    : `${startUsage.cpu.toFixed(1)}% / ${startUsage.memory.toFixed(1)}%`;
  const profileLabel = profile[0].toUpperCase() + profile.slice(1);
  const outcome = note.replaceAll('|', '\\|');

  if (!existsSync(reportPath)) {
    console.error(`Không tìm thấy file báo cáo để ghi k6: ${reportPath}`);
    return;
  }
  const report = readFileSync(reportPath, 'utf8');
  const completed = !stopped && summary && requests !== null;
  const heading = completed
    ? '### 2.1. Các lượt chạy hoàn tất'
    : '### 2.2. Các lượt bị gián đoạn hoặc không khởi chạy';
  const passes = summary?.root_group?.checks?.['search returned a valid room list']?.passes;
  const row = completed
    ? `| ${timestamp} | ${profileLabel} | ${duration === '30 giây' && profile === 'load' ? `${display(vus, 0)} VU, 30 giây` : `${display(vus, 0)} VU${duration === '0 giây' ? '' : `, ${duration}`}`} | ${display(requests, 0)} | ${display(rps)} | ${display(avg)} | ${display(p95)} | ${display(max)} | ${errors === null ? '—' : `${display(errors * 100)}%`} | ${limited === null ? '—' : `${display(limited * 100)}%`} | ${passes == null ? 'Hoàn tất' : `${passes}/${requests} kiểm tra thành công`} |`
    : `| ${timestamp} | ${profileLabel}${vus ? `, ${display(vus, 0)} VU` : ''} | ${usage} | ${outcome} |`;
  const updated = insertTableRow(report, heading, row);
  if (!updated) {
    console.error(`Không thể thêm hàng vào bảng trong báo cáo: ${reportPath}`);
    return;
  }
  writeFileSync(reportPath, updated, 'utf8');
  console.log(`Đã tự ghi kết quả vào ${reportPath}`);
}

function readCpuTimes() {
  let total = 0;
  let idle = 0;
  for (const { times } of cpus()) {
    total += times.user + times.nice + times.sys + times.idle + times.irq;
    idle += times.idle;
  }
  return { total, idle };
}

function readUsage(previous) {
  const current = readCpuTimes();
  const elapsed = current.total - previous.total;
  const idle = current.idle - previous.idle;
  const totalMemory = totalmem();
  const available = freemem();
  if (elapsed <= 0 || idle < 0 || idle > elapsed || totalMemory <= 0 || available > totalMemory) {
    throw new Error('Không đọc được mức sử dụng CPU hoặc RAM.');
  }
  return {
    current,
    cpu: 100 * (elapsed - idle) / elapsed,
    memory: 100 * (totalMemory - available) / totalMemory,
  };
}

function formatUsage({ cpu, memory }) {
  return `CPU ${cpu.toFixed(1)}%, RAM ${memory.toFixed(1)}%`;
}

function reachedLimit({ cpu, memory }) {
  return cpu >= resourceLimit || memory >= resourceLimit;
}

async function run(profile, loadVus) {
  const before = readCpuTimes();
  await delay(sampleInterval);
  let usage = readUsage(before);
  const startedAt = Date.now();
  const startUsage = usage;
  if (reachedLimit(usage)) {
    console.error(`Chưa chạy k6. Máy đã chạm ngưỡng ${resourceLimit}% (${formatUsage(usage)}).`);
    appendReport({ profile, loadVus, startedAt, finishedAt: Date.now(), startUsage, endUsage: usage, stopped: true,
      note: 'Không khởi chạy vì CPU/RAM nền đã chạm ngưỡng.' });
    return 1;
  }

  console.log(`Chạy k6 ${profile} với ngưỡng ${resourceLimit}% (${formatUsage(usage)}).`);
  const script = join(__dirname, 'room-availability.js');
  mkdirSync(summaryDirectory, { recursive: true });
  const stamp = new Date(startedAt).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const summaryPath = join(summaryDirectory, `${stamp}-${profile}.json`);
  const args = ['run', '--summary-export', summaryPath, '-e', `PROFILE=${profile}`];
  if (loadVus !== undefined) args.push('-e', `LOAD_VUS=${loadVus}`);
  const child = spawn('k6', [...args, script], { stdio: 'inherit', windowsHide: true });
  let stopped = false;
  let stopReason = '';
  function stop(reason) {
    stopped = true;
    stopReason = reason;
    clearInterval(monitor);
    console.error(`Đã yêu cầu dừng k6. ${reason}`);
    child.kill();
  }

  const monitor = setInterval(() => {
    try {
      usage = readUsage(usage.current);
    } catch (error) {
      stop(error.message);
      return;
    }
    if (reachedLimit(usage)) stop(`Máy đã chạm ngưỡng ${resourceLimit}% (${formatUsage(usage)}).`);
  }, sampleInterval);

  try {
    const [code, signal] = await once(child, 'exit');
    const finishedAt = Date.now();
    const finalNote = stopped
      ? `Bị watchdog dừng: ${stopReason}; số liệu tổng kết có thể không đầy đủ.`
      : code === 0 ? 'Hoàn tất.' : `k6 kết thúc với mã ${code ?? signal ?? 'không xác định'}; xem JSON summary.`;
    appendReport({ profile, loadVus, summaryPath, startedAt, finishedAt, startUsage, endUsage: usage, stopped, note: finalNote });
    return stopped ? 1 : (code ?? 1);
  } finally {
    clearInterval(monitor);
  }
}

const [profile, loadVus, extra] = process.argv.slice(2);
if (!['smoke', 'load', 'stress', 'spike'].includes(profile) || extra !== undefined || (profile !== 'load' && loadVus !== undefined)) {
  console.error('Cách chạy: node run-k6.cjs load [số VU] hoặc node run-k6.cjs smoke|stress|spike');
  process.exitCode = 1;
} else {
  run(profile, loadVus).then(code => { process.exitCode = code; }).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
