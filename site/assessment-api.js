(function () {
  const cfg = window.ASSESSMENT_CONFIG || {};
  function missingConfig() {
    return !cfg.supabaseUrl || !cfg.supabaseAnonKey || !window.supabase || !window.supabase.createClient;
  }
  function client() {
    if (missingConfig()) return null;
    if (!window.__assessmentSupabase) {
      window.__assessmentSupabase = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
        auth: { persistSession: false, autoRefreshToken: false }
      });
    }
    return window.__assessmentSupabase;
  }
  function toError(prefix, error) {
    const msg = error && (error.message || error.code || JSON.stringify(error));
    return new Error(prefix + (msg ? ': ' + msg : ''));
  }
  async function insert(table, payload) {
    const sb = client();
    if (!sb) return { ok: false, skipped: true, reason: 'missing-config' };
    const { error } = await sb.from(table).insert(payload);
    if (error) throw toError('Supabase insert failed for ' + table, error);
    return { ok: true };
  }
  async function select(table, columns, opts) {
    const sb = client();
    if (!sb) return [];
    let q = sb.from(table).select(columns || '*');
    if (opts && opts.orderBy) q = q.order(opts.orderBy, { ascending: !!opts.ascending });
    if (opts && opts.limit) q = q.limit(opts.limit);
    const { data, error } = await q;
    if (error) throw toError('Supabase select failed for ' + table, error);
    return data || [];
  }
  function parseDate(value) {
    if (!value) return null;
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  function normalizeResultRow(r) {
    return {
      technician: r.technician,
      test: r.assessment_test,
      model: r.model,
      startedAt: r.started_at,
      submittedAt: r.submitted_at,
      exportedAt: r.exported_at,
      durationSeconds: r.duration_seconds,
      scorePercent: r.score_percent,
      totalWeight: r.total_weight,
      earnedScore: r.earned_score,
      failedCount: r.failed_count,
      failedPercent: r.failed_percent,
      criticalFails: r.critical_fails,
      secondTryCount: r.second_try_count,
      techPercent: r.tech_percent,
      level: r.level,
      passed: r.passed,
      areaPercents: r.area_percents || {},
      raw: r.payload || r
    };
  }
  function normalizeStartRow(r) {
    return {
      technician: r.technician,
      model: r.model,
      startedAt: r.started_at,
      path: r.path,
      ip: r.ip || null,
      clientMeta: r.client_meta || {}
    };
  }
  function normalizeLoginRow(r) {
    return {
      ts: r.ts || r.created_at,
      user: r.user_name,
      ip: r.ip,
      details: r.details || {}
    };
  }
  function summarise(results, starts, logins) {
    const normalizedResults = results.map(normalizeResultRow);
    const normalizedStarts = starts.map(normalizeStartRow);
    const normalizedLogins = logins.map(normalizeLoginRow);
    const scores = normalizedResults.map(r => r.scorePercent).filter(v => typeof v === 'number');
    const durations = normalizedResults.map(r => r.durationSeconds).filter(v => typeof v === 'number');
    const techs = new Set();
    normalizedResults.forEach(r => { if (r.technician) techs.add(String(r.technician).trim()); });
    normalizedStarts.forEach(r => { if (r.technician) techs.add(String(r.technician).trim()); });
    const passCount = normalizedResults.filter(r => r.passed === true).length;
    const latestMap = new Map();
    [...normalizedResults].sort((a,b)=>(parseDate(b.submittedAt)||0)-(parseDate(a.submittedAt)||0)).forEach(r => {
      const key = r.technician || 'anonymous';
      if (!latestMap.has(key)) latestMap.set(key, r);
    });
    return {
      ok: true,
      generatedAt: new Date().toISOString(),
      summary: {
        totalStarts: normalizedStarts.length,
        totalSubmissions: normalizedResults.length,
        uniqueTechnicians: techs.size,
        averageScore: scores.length ? Math.round((scores.reduce((a,b)=>a+b,0)/scores.length)*10)/10 : null,
        averageDurationSeconds: durations.length ? Math.round((durations.reduce((a,b)=>a+b,0)/durations.length)*10)/10 : null,
        passRate: normalizedResults.length ? Math.round((passCount/normalizedResults.length)*1000)/10 : null
      },
      latestResults: [...latestMap.values()].slice(0,50),
      recentSubmissions: [...normalizedResults].sort((a,b)=>(parseDate(b.submittedAt)||0)-(parseDate(a.submittedAt)||0)).slice(0,100),
      recentStarts: [...normalizedStarts].sort((a,b)=>(parseDate(b.startedAt)||0)-(parseDate(a.startedAt)||0)).slice(0,100),
      recentLogins: [...normalizedLogins].sort((a,b)=>(parseDate(b.ts)||0)-(parseDate(a.ts)||0)).slice(0,100)
    };
  }
  window.AssessmentApi = {
    isConfigured: function(){ return !!client(); },
    async logSessionStart(payload) {
      return insert('assessment_session_starts', {
        assessment_test: payload.test || null,
        technician: payload.technician || null,
        model: payload.model || null,
        started_at: payload.startedAt || new Date().toISOString(),
        path: payload.path || null,
        client_meta: payload.clientMeta || null
      });
    },
    async saveComments(payload) {
      return insert('assessment_comments', {
        assessment_test: payload.test || null,
        technician: payload.technician || null,
        model: payload.model || null,
        started_at: payload.startedAt || null,
        exported_at: payload.exportedAt || new Date().toISOString(),
        comments: payload.comments || {}
      });
    },
    async submitResult(payload) {
      const s = payload.summary || {};
      return insert('assessment_results', {
        assessment_test: payload.test || null,
        technician: payload.technician || null,
        model: payload.model || null,
        started_at: payload.startedAt || null,
        submitted_at: payload.finishedAt || payload.exportedAt || new Date().toISOString(),
        exported_at: payload.exportedAt || new Date().toISOString(),
        duration_seconds: payload.durationSeconds ?? null,
        question_ids: payload.questionIds || [],
        score_percent: s.percent ?? null,
        total_weight: s.totalWeight ?? null,
        earned_score: s.earned ?? null,
        failed_count: s.failedCount ?? null,
        failed_percent: s.failedPercent ?? null,
        critical_fails: s.criticalFails ?? null,
        second_try_count: s.secondTry ?? null,
        tech_percent: s.techPercent ?? null,
        level: s.level || null,
        passed: s.passed ?? null,
        area_percents: s.areaPercents || {},
        payload: payload
      });
    },
    async loadHistory(limit) {
      const rows = await select('assessment_results', '*', { orderBy: 'submitted_at', limit: limit || 500 });
      return rows.map(r => r.payload || {
        exportedAt: r.exported_at,
        test: r.assessment_test,
        technician: r.technician,
        model: r.model,
        startedAt: r.started_at,
        finishedAt: r.submitted_at,
        durationSeconds: r.duration_seconds,
        summary: {
          percent: r.score_percent,
          totalWeight: r.total_weight,
          earned: r.earned_score,
          failedCount: r.failed_count,
          failedPercent: r.failed_percent,
          criticalFails: r.critical_fails,
          secondTry: r.second_try_count,
          techPercent: r.tech_percent,
          level: r.level,
          passed: r.passed,
          areaPercents: r.area_percents || {}
        }
      });
    },
    async loadDashboard(limit) {
      const rows = await select('assessment_results', '*', { orderBy: 'submitted_at', limit: limit || 1000 });
      const starts = await select('assessment_session_starts', '*', { orderBy: 'started_at', limit: 1000 });
      const logins = await select('assessment_logins', '*', { orderBy: 'ts', limit: 1000 });
      return summarise(rows, starts, logins);
    }
  };
})();
