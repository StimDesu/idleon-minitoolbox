// Only explicitly selected UI fields belong here. Never serialize the loaded profile.
window.ToolPrefs = (() => {
  const key = tool => "tb-settings-v1:" + tool;
  function read(tool) {
    try {
      const data = JSON.parse(localStorage.getItem(key(tool)));
      if (data && typeof data === "object" && !Array.isArray(data)) return data;
    } catch {}
    return {};
  }
  function watch(tool, snapshot) {
    function save(event) {
      // Numeric controls normally commit on blur. Also keep a valid edit
      // when the user closes the browser before leaving the field.
      const el = event?.type === "input" ? event.target : null;
      const data = snapshot(el?.type === "number" && el.value && el.validity.valid ? el : null);
      if (data) {
        try { localStorage.setItem(key(tool), JSON.stringify(data)); } catch {}
      }
    }
    // Register after the tool handlers. Ignore synthetic clicks from save import.
    for (const type of ["input", "change", "click"]) {
      window.addEventListener(type, event => {
        if (event.isTrusted) save(event);
      });
    }
    return save;
  }
  function fields(ids) {
    const result = {};
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el) result[id] = el.type === "checkbox" ? el.checked : el.value;
    }
    return result;
  }
  function apply(ids, data) {
    for (const id of ids) {
      const el = document.getElementById(id), value = data?.[id];
      if (!el) continue;
      if (el.type === "checkbox") {
        if (typeof value === "boolean") el.checked = value;
      } else if (typeof value === "string") {
        if (el.options && !Array.from(el.options).some(opt => opt.value === value)) continue;
        if (el.type === "number" && (!value || !Number.isFinite(+value) ||
            (el.min && +value < +el.min) || (el.max && +value > +el.max))) continue;
        el.value = value;
      }
    }
  }
  function numericMap(data) {
    const out = {};
    for (const [k,v] of Object.entries(data || {})) {
      if (!/^-?\d+$/.test(k)) continue;
      if (Number.isFinite(v) || typeof v === "boolean") out[k] = v;
      else if (v && typeof v === "object") out[k] = numericMap(v);
    }
    return out;
  }
  function restore(options, data) {
    for (const k of Object.keys(options)) {
      const value = data?.[k], initial = options[k];
      if (value == null || initial == null) continue;
      if (initial instanceof Set) {
        if (Array.isArray(value)) options[k] = new Set(value.filter(Number.isInteger));
      } else if (typeof initial === "object") options[k] = numericMap(value);
      else if (typeof initial === typeof value && (typeof value !== "number" || Number.isFinite(value))) options[k] = value;
    }
    return options;
  }
  return {read, watch, fields, apply, restore};
})();
