import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Circle,
  Plus,
  Trash2,
  TrendingUp,
  PieChart,
  Activity,
  ListTodo,
} from "lucide-react";

const STATUS_META = {
  completed: {
    label: "Completed",
    color: "#22d3ee",
    bg: "rgba(34, 211, 238, 0.12)",
    border: "rgba(34, 211, 238, 0.3)",
    text: "#22d3ee",
  },
  in_progress: {
    label: "In Progress",
    color: "#a855f7",
    bg: "rgba(168, 85, 247, 0.14)",
    border: "rgba(168, 85, 247, 0.32)",
    text: "#c084fc",
  },
  pending: {
    label: "Pending",
    color: "#64748b",
    bg: "rgba(100, 116, 139, 0.14)",
    border: "rgba(148, 163, 184, 0.25)",
    text: "#94a3b8",
  },
};

function clampPct(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.min(100, Math.max(0, num));
}

export default function ProgressAnalytics({
  analytics,
  loading,
  onCreateTask,
  onUpdateTaskStatus,
  onDeleteTask,
  onNavigateRoadmap,
}) {
  const [timeframe, setTimeframe] = useState("daily");
  const [hoveredSegment, setHoveredSegment] = useState(null);
  const [hoveredPointIdx, setHoveredPointIdx] = useState(null);
  const [taskFilter, setTaskFilter] = useState("all");
  const [newTaskText, setNewTaskText] = useState("");
  const [newTaskStatus, setNewTaskStatus] = useState("pending");
  const [submittingTask, setSubmittingTask] = useState(false);

  const summary = analytics?.summary || {
    total_tasks: 0,
    completed_tasks: 0,
    in_progress_tasks: 0,
    pending_tasks: 0,
    completion_percentage: 0,
    status_breakdown: [
      { status: "completed", label: "Completed", count: 0, percentage: 0 },
      { status: "in_progress", label: "In Progress", count: 0, percentage: 0 },
      { status: "pending", label: "Pending", count: 0, percentage: 0 },
    ],
  };

  const totalTasks = Number(summary.total_tasks || 0);
  const completedTasks = Number(summary.completed_tasks || 0);
  const completionPct =
    totalTasks > 0
      ? clampPct(Math.round((completedTasks / totalTasks) * 1000) / 10)
      : 0;

  // Overall progress ring geometry
  const ringRadius = 56;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - completionPct / 100);

  // Doughnut breakdown geometry (using strokeDasharray so 100% single slice works cleanly)
  const donutRadius = 54;
  const donutCircumference = 2 * Math.PI * donutRadius;

  const breakdownItems = useMemo(() => {
    const raw = Array.isArray(summary.status_breakdown)
      ? summary.status_breakdown
      : [];
    let cumulativeFraction = 0;
    return raw.map((item) => {
      const count = Number(item.count || 0);
      const fraction = totalTasks > 0 ? count / totalTasks : 0;
      const percentage =
        totalTasks > 0
          ? clampPct(Math.round((count / totalTasks) * 1000) / 10)
          : 0;
      const dashLength = fraction * donutCircumference;
      const dashOffset = -cumulativeFraction * donutCircumference;
      cumulativeFraction += fraction;
      return {
        ...item,
        count,
        percentage,
        dashLength,
        dashOffset,
        meta: STATUS_META[item.status] || STATUS_META.pending,
      };
    });
  }, [summary.status_breakdown, totalTasks, donutCircumference]);

  const activeHoverSegment =
    hoveredSegment != null
      ? breakdownItems.find((b) => b.status === hoveredSegment) || null
      : null;

  // Completion over time series
  const timeSeries = useMemo(() => {
    const series = analytics?.completion_over_time?.[timeframe];
    return Array.isArray(series) ? series : [];
  }, [analytics, timeframe]);

  const totalCompletedInWindow = useMemo(
    () => timeSeries.reduce((sum, pt) => sum + Number(pt.completed || 0), 0),
    [timeSeries]
  );

  const tasksList = useMemo(() => {
    const all = Array.isArray(analytics?.tasks) ? analytics.tasks : [];
    if (taskFilter === "all") return all;
    return all.filter((t) => t.status === taskFilter);
  }, [analytics, taskFilter]);

  async function handleAddSubmit(e) {
    e.preventDefault();
    const trimmed = newTaskText.trim();
    if (!trimmed || submittingTask) return;
    setSubmittingTask(true);
    try {
      const ok = await onCreateTask({
        task_text: trimmed,
        status: newTaskStatus,
      });
      if (ok) {
        setNewTaskText("");
        setNewTaskStatus("pending");
      }
    } finally {
      setSubmittingTask(false);
    }
  }

  // SVG Line Chart coordinates
  const chartW = 540;
  const chartH = 200;
  const padLeft = 36;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 30;
  const plotW = chartW - padLeft - padRight;
  const plotH = chartH - padTop - padBottom;

  const maxCompleted = Math.max(
    ...timeSeries.map((pt) => Number(pt.completed || 0)),
    4
  );

  const chartPoints = timeSeries.map((pt, i) => {
    const x =
      timeSeries.length <= 1
        ? padLeft + plotW / 2
        : padLeft + (i / (timeSeries.length - 1)) * plotW;
    const val = Number(pt.completed || 0);
    const y = padTop + plotH - (val / maxCompleted) * plotH;
    return { ...pt, x, y, val, index: i };
  });

  const linePointsAttr = chartPoints.map((p) => `${p.x},${p.y}`).join(" ");
  const areaPointsAttr =
    chartPoints.length > 0
      ? `${chartPoints[0].x},${padTop + plotH} ${linePointsAttr} ${chartPoints[chartPoints.length - 1].x},${padTop + plotH}`
      : "";

  const hoveredPoint =
    hoveredPointIdx != null ? chartPoints[hoveredPointIdx] || null : null;

  return (
    <section className="analytics-section" aria-label="Project Progress Analytics">
      <div className="analytics-section-header">
        <div>
          <span className="section-number">REAL-TIME ANALYTICS</span>
          <h2>Project Progress &amp; Task Insights</h2>
          <p>
            Live metrics computed directly from your tracked roadmap and project tasks.
          </p>
        </div>
        {loading && (
          <span className="analytics-sync-badge">
            <span className="loading-spinner" style={{ width: 13, height: 13 }} />
            Syncing…
          </span>
        )}
      </div>

      {/* Top 3 Charts Grid */}
      <div className="analytics-charts-grid">
        {/* 1. Overall Project Progress */}
        <article className="panel analytics-card">
          <div className="panel-heading" style={{ marginBottom: 12 }}>
            <div>
              <h2>Project Progress</h2>
              <p>Completed tasks / total tasks × 100</p>
            </div>
            <div className="panel-icon green-icon">
              <TrendingUp size={18} />
            </div>
          </div>

          <div className="progress-ring-wrap">
            <div className="progress-ring-box">
              <svg viewBox="0 0 140 140" className="progress-ring-svg">
                <defs>
                  <linearGradient id="cbRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#6366f1" />
                    <stop offset="55%" stopColor="#8b5cf6" />
                    <stop offset="100%" stopColor="#22d3ee" />
                  </linearGradient>
                </defs>
                <circle
                  cx="70"
                  cy="70"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(148, 163, 184, 0.16)"
                  strokeWidth="12"
                />
                <circle
                  cx="70"
                  cy="70"
                  r={ringRadius}
                  fill="none"
                  stroke="url(#cbRingGrad)"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  transform="rotate(-90 70 70)"
                  className="progress-ring-arc"
                />
              </svg>
              <div className="progress-ring-center">
                <strong>{completionPct}%</strong>
                <span>Complete</span>
              </div>
            </div>

            <div className="progress-ring-details">
              <div className="progress-metric-row">
                <span>Completed Tasks</span>
                <strong>{completedTasks}</strong>
              </div>
              <div className="progress-metric-row">
                <span>Total Tasks</span>
                <strong>{totalTasks}</strong>
              </div>
              <div className="progress-metric-row">
                <span>Remaining</span>
                <strong>{Math.max(0, totalTasks - completedTasks)}</strong>
              </div>
              <div className="progress-bar-track" style={{ marginTop: 8 }}>
                <div
                  className="progress-bar-fill"
                  style={{ width: `${completionPct}%` }}
                />
              </div>
            </div>
          </div>

          {totalTasks === 0 && (
            <p className="analytics-empty-hint">
              No tasks tracked yet. Add a task below or{" "}
              <button
                type="button"
                className="analytics-inline-link"
                onClick={onNavigateRoadmap}
              >
                generate a roadmap
              </button>{" "}
              to begin.
            </p>
          )}
        </article>

        {/* 2. Task Status Breakdown Doughnut */}
        <article className="panel analytics-card">
          <div className="panel-heading" style={{ marginBottom: 12 }}>
            <div>
              <h2>Task Status Breakdown</h2>
              <p>Distribution across task states</p>
            </div>
            <div className="panel-icon purple-icon">
              <PieChart size={18} />
            </div>
          </div>

          <div className="donut-layout">
            <div className="donut-svg-wrap">
              <svg viewBox="0 0 140 140" className="donut-svg">
                <circle
                  cx="70"
                  cy="70"
                  r={donutRadius}
                  fill="none"
                  stroke="rgba(148, 163, 184, 0.14)"
                  strokeWidth="16"
                />
                {totalTasks > 0 &&
                  breakdownItems.map((seg) =>
                    seg.count > 0 ? (
                      <circle
                        key={seg.status}
                        cx="70"
                        cy="70"
                        r={donutRadius}
                        fill="none"
                        stroke={seg.meta.color}
                        strokeWidth={hoveredSegment === seg.status ? 20 : 16}
                        strokeDasharray={`${seg.dashLength} ${donutCircumference}`}
                        strokeDashoffset={seg.dashOffset}
                        transform="rotate(-90 70 70)"
                        className="donut-segment"
                        onMouseEnter={() => setHoveredSegment(seg.status)}
                        onMouseLeave={() => setHoveredSegment(null)}
                      />
                    ) : null
                  )}
              </svg>
              <div className="donut-center">
                {activeHoverSegment ? (
                  <>
                    <strong>{activeHoverSegment.count}</strong>
                    <span>
                      {activeHoverSegment.label} ({activeHoverSegment.percentage}%)
                    </span>
                  </>
                ) : (
                  <>
                    <strong>{totalTasks}</strong>
                    <span>Total Tasks</span>
                  </>
                )}
              </div>
            </div>

            <div className="donut-legend">
              {breakdownItems.map((seg) => (
                <div
                  key={seg.status}
                  className={`donut-legend-row ${hoveredSegment === seg.status ? "active" : ""}`}
                  onMouseEnter={() => setHoveredSegment(seg.status)}
                  onMouseLeave={() => setHoveredSegment(null)}
                >
                  <span
                    className="donut-legend-dot"
                    style={{ background: seg.meta.color }}
                  />
                  <span className="donut-legend-label">{seg.label}</span>
                  <strong className="donut-legend-count">{seg.count}</strong>
                  <span className="donut-legend-pct">{seg.percentage}%</span>
                </div>
              ))}
            </div>
          </div>
        </article>

        {/* 3. Task Completion Over Time Line Chart */}
        <article className="panel analytics-card analytics-chart-wide">
          <div className="panel-heading" style={{ marginBottom: 14 }}>
            <div>
              <h2>Task Completion Over Time</h2>
              <p>
                Based on real task completion timestamps ({totalCompletedInWindow} completed in view)
              </p>
            </div>
            <div className="timeframe-toggle" role="tablist" aria-label="Timeframe">
              {[
                { key: "daily", label: "Daily" },
                { key: "weekly", label: "Weekly" },
                { key: "monthly", label: "Monthly" },
              ].map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={timeframe === key}
                  className={timeframe === key ? "active" : ""}
                  onClick={() => {
                    setTimeframe(key);
                    setHoveredPointIdx(null);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="completion-chart-box">
            {hoveredPoint && (
              <div
                className="chart-tooltip"
                style={{
                  left: `${Math.min(82, Math.max(18, (hoveredPoint.x / chartW) * 100))}%`,
                }}
              >
                <strong>{hoveredPoint.label}</strong>
                <span>{hoveredPoint.val} completed</span>
                <small>{hoveredPoint.cumulative} cumulative</small>
              </div>
            )}

            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="completion-line-svg"
              onMouseLeave={() => setHoveredPointIdx(null)}
            >
              <defs>
                <linearGradient id="cbCompletionArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#6366f1" stopOpacity="0.01" />
                </linearGradient>
                <linearGradient id="cbCompletionStroke" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#818cf8" />
                  <stop offset="100%" stopColor="#22d3ee" />
                </linearGradient>
              </defs>

              {/* Y-axis gridlines */}
              {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
                const y = padTop + plotH - ratio * plotH;
                const tickVal = Math.round(ratio * maxCompleted);
                return (
                  <g key={idx}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={chartW - padRight}
                      y2={y}
                      stroke="rgba(148, 163, 184, 0.14)"
                      strokeDasharray="4 4"
                    />
                    <text
                      x={padLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="10"
                      fill="#64748b"
                    >
                      {tickVal}
                    </text>
                  </g>
                );
              })}

              {/* Vertical hover guide */}
              {hoveredPoint && (
                <line
                  x1={hoveredPoint.x}
                  y1={padTop}
                  x2={hoveredPoint.x}
                  y2={padTop + plotH}
                  stroke="rgba(34, 211, 238, 0.35)"
                  strokeDasharray="3 3"
                />
              )}

              {/* Area & Line */}
              {chartPoints.length > 0 && (
                <>
                  <polygon points={areaPointsAttr} fill="url(#cbCompletionArea)" />
                  <polyline
                    fill="none"
                    stroke="url(#cbCompletionStroke)"
                    strokeWidth="2.75"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    points={linePointsAttr}
                  />
                </>
              )}

              {/* Data points + X labels + hover zones */}
              {chartPoints.map((pt, idx) => {
                const isHovered = hoveredPointIdx === idx;
                const showLabel =
                  timeframe !== "daily" ||
                  idx % 2 === 0 ||
                  idx === chartPoints.length - 1;
                const sliceW =
                  chartPoints.length > 1 ? plotW / (chartPoints.length - 1) : plotW;
                return (
                  <g key={pt.key}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isHovered ? 6 : pt.val > 0 ? 4 : 2.5}
                      fill={isHovered ? "#22d3ee" : "#818cf8"}
                      stroke="#0f172a"
                      strokeWidth="2"
                      className="chart-dot"
                    />
                    {showLabel && (
                      <text
                        x={pt.x}
                        y={chartH - 8}
                        textAnchor="middle"
                        fontSize="10"
                        fill={isHovered ? "#f8fafc" : "#64748b"}
                        fontWeight={isHovered ? "700" : "500"}
                      >
                        {pt.short_label}
                      </text>
                    )}
                    <rect
                      x={pt.x - sliceW / 2}
                      y={padTop}
                      width={sliceW}
                      height={plotH + padBottom}
                      fill="transparent"
                      style={{ cursor: "pointer" }}
                      onMouseEnter={() => setHoveredPointIdx(idx)}
                    />
                  </g>
                );
              })}
            </svg>
          </div>

          {totalCompletedInWindow === 0 && (
            <p className="analytics-empty-hint" style={{ marginTop: 8 }}>
              <Activity size={13} style={{ verticalAlign: "-2px", marginRight: 5 }} />
              No completed tasks recorded in this timeframe yet. Complete a task to plot real timestamps.
            </p>
          )}
        </article>
      </div>

      {/* 4. Interactive Project Task Tracker */}
      <article className="panel tasks-tracker-card">
        <div className="panel-heading" style={{ marginBottom: 16 }}>
          <div>
            <h2>Project Task Tracker</h2>
            <p>
              Create, update, complete, reopen, or delete tasks — all graphs update automatically.
            </p>
          </div>
          <div className="panel-icon green-icon">
            <ListTodo size={18} />
          </div>
        </div>

        <form className="task-create-form" onSubmit={handleAddSubmit}>
          <input
            className="form-input"
            type="text"
            placeholder="Add a new learning or project task…"
            value={newTaskText}
            onChange={(e) => setNewTaskText(e.target.value)}
            maxLength={500}
            required
          />
          <select
            className="form-select task-create-status"
            value={newTaskStatus}
            onChange={(e) => setNewTaskStatus(e.target.value)}
            aria-label="Initial task status"
          >
            <option value="pending">Pending</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
          </select>
          <button
            className="primary-button"
            type="submit"
            disabled={submittingTask || !newTaskText.trim()}
          >
            <Plus size={14} /> Add Task
          </button>
        </form>

        <div className="task-filter-row">
          {[
            { key: "all", label: `All (${totalTasks})` },
            { key: "pending", label: `Pending (${summary.pending_tasks || 0})` },
            { key: "in_progress", label: `In Progress (${summary.in_progress_tasks || 0})` },
            { key: "completed", label: `Completed (${completedTasks})` },
          ].map(({ key, label }) => (
            <button
              key={key}
              type="button"
              className={`task-filter-pill ${taskFilter === key ? "active" : ""}`}
              onClick={() => setTaskFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>

        {tasksList.length === 0 ? (
          <div className="empty-state" style={{ padding: "32px 16px" }}>
            <div className="empty-icon"><ListTodo size={20} /></div>
            <h3>No tasks in this view</h3>
            <p>
              {totalTasks === 0
                ? "Add a task above or generate a learning roadmap to track your progress."
                : "Try switching the status filter above."}
            </p>
          </div>
        ) : (
          <div className="tracker-task-list">
            {tasksList.map((task) => {
              const meta = STATUS_META[task.status] || STATUS_META.pending;
              const isDone = task.status === "completed";
              return (
                <div
                  key={task.task_id}
                  className={`tracker-task-row ${isDone ? "completed" : ""}`}
                >
                  <button
                    type="button"
                    className="tracker-task-toggle"
                    title={isDone ? "Reopen task" : "Mark completed"}
                    onClick={() =>
                      onUpdateTaskStatus(task, isDone ? "pending" : "completed")
                    }
                  >
                    {isDone ? (
                      <CheckCircle2 size={18} style={{ color: "#22d3ee" }} />
                    ) : task.status === "in_progress" ? (
                      <Clock size={18} style={{ color: "#a855f7" }} />
                    ) : (
                      <Circle size={18} style={{ color: "#64748b" }} />
                    )}
                  </button>

                  <div className="tracker-task-info">
                    <span className="tracker-task-text">{task.task_text}</span>
                    <small>
                      Week {task.week_number}
                      {task.completed_at
                        ? ` • Completed ${new Date(task.completed_at).toLocaleDateString()}`
                        : ""}
                    </small>
                  </div>

                  <select
                    className="tracker-status-select"
                    value={task.status}
                    style={{
                      color: meta.text,
                      background: meta.bg,
                      borderColor: meta.border,
                    }}
                    aria-label={`Status for ${task.task_text}`}
                    onChange={(e) => onUpdateTaskStatus(task, e.target.value)}
                  >
                    <option value="pending">Pending</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                  </select>

                  <button
                    type="button"
                    className="tracker-delete-btn"
                    title="Delete task"
                    onClick={() => onDeleteTask(task)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </article>
    </section>
  );
}
