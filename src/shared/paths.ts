function safeDecodePercent(raw: string): string {
  return raw.replace(/(?:%[0-9A-Fa-f]{2})+/g, (run) => {
    try {
      return decodeURIComponent(run);
    } catch {
      return run.replace(/%[0-7][0-9A-Fa-f]/g, (asciiSeq) => {
        try {
          return decodeURIComponent(asciiSeq);
        } catch {
          return asciiSeq;
        }
      });
    }
  });
}

export function isUncOrDevicePath(p: string): boolean {
  const s = (p || "").trim();
  return /^[\\/]{2}/.test(s);
}

export function isRemoteFileUri(raw: string): boolean {
  const trimmed = (raw || "").trim();
  if (!/^file:\/\//i.test(trimmed)) return false;
  const rest = trimmed.slice("file://".length);

  if (/^localhost\//i.test(rest)) {
    if (/^localhost\/\/+/i.test(rest)) return true;
    const decoded = safeDecodePercent(rest.slice("localhost".length));
    return isUncOrDevicePath(decoded);
  }

  if (rest.startsWith("/")) {
    if (rest.startsWith("//")) return true;
    const decoded = safeDecodePercent(rest);
    return isUncOrDevicePath(decoded);
  }

  if (/^[a-zA-Z](?::|%3[aA])(?:[\\/]|$)/.test(rest)) {
    const decoded = safeDecodePercent(rest);
    return isUncOrDevicePath(decoded);
  }

  return true;
}

export function isUnsafeRemotePath(raw: string): boolean {
  if (!raw || typeof raw !== "string") return false;
  if (isRemoteFileUri(raw) || isUncOrDevicePath(raw)) return true;
  return isUncOrDevicePath(unwrapFileUri(raw));
}

export function unwrapFileUri(raw: string): string {
  const trimmed = (raw || "").trim();
  if (!/^file:\/\//i.test(trimmed)) return trimmed;
  if (isRemoteFileUri(trimmed)) return "";

  let rest = trimmed.slice("file://".length);
  if (/^localhost\//i.test(rest)) {
    rest = rest.slice("localhost".length);
  }
  if (rest.startsWith("//")) return "";

  // Decode percent-encoded Windows drive colons (e.g., file:///c%3A/Users/...)
  rest = rest.replace(/^(\/?[a-zA-Z])%3[aA](?=[\\/]|$)/, "$1:");

  // Windows drive letter URI: file:///C:/Users/... or file://C:/Users/...
  if (/^\/[a-zA-Z]:[\\/]/.test(rest) || /^\/[a-zA-Z]:$/.test(rest)) {
    const decoded = safeDecodePercent(rest.slice(1));
    return isUncOrDevicePath(decoded) ? "" : decoded;
  }
  if (/^[a-zA-Z]:[\\/]/.test(rest) || /^[a-zA-Z]:$/.test(rest)) {
    const decoded = safeDecodePercent(rest);
    return isUncOrDevicePath(decoded) ? "" : decoded;
  }
  const decoded = safeDecodePercent(rest);
  return isUncOrDevicePath(decoded) ? "" : decoded;
}

export function isWindowsPath(p: string): boolean {
  const s = (p || "").trim();
  return /^[a-zA-Z]:[\\/]/.test(s) || /^[a-zA-Z]:$/.test(s) || /^\\\\[^\\/]+[\\/][^\\/]+/.test(s);
}

export function isAbsoluteLocalPath(p: string): boolean {
  const s = (p || "").trim();
  if (!s || isUncOrDevicePath(s) || isRemoteFileUri(s)) return false;
  return s.startsWith("/") || /^[a-zA-Z]:(?:[\\/]|$)/.test(s);
}

function stripTrailingSeparators(p: string): string {
  if (!p) return "";
  if (p === "/") return "/";
  if (/^[a-zA-Z]:[\\/]$/.test(p)) return p;
  const uncRoot = p.match(/^(\\\\[^\\/]+\\[^\\/]+)[\\/]*$/);
  if (uncRoot) return uncRoot[1];
  return p.replace(/[\\/]+$/, "");
}

export function sameLocalPath(a: string, b: string): boolean {
  const ua = stripTrailingSeparators(unwrapFileUri(a));
  const ub = stripTrailingSeparators(unwrapFileUri(b));
  if (!ua || !ub) return ua === ub;
  if (isWindowsPath(ua) || isWindowsPath(ub)) {
    return (
      ua.replace(/\\/g, "/").toLowerCase() ===
      ub.replace(/\\/g, "/").toLowerCase()
    );
  }
  return ua === ub;
}

export function pathBaseName(p: string): string {
  const clean = stripTrailingSeparators((p || "").trim());
  if (!clean || clean === "/" || /^[a-zA-Z]:[\\/]?$/.test(clean)) return clean;
  const idx = Math.max(clean.lastIndexOf("/"), clean.lastIndexOf("\\"));
  return idx >= 0 ? clean.slice(idx + 1) : clean;
}

export function pathDirName(p: string): string {
  const clean = stripTrailingSeparators((p || "").trim());
  if (!clean) return "";
  if (clean === "/") return "/";
  if (/^[a-zA-Z]:[\\/]?$/.test(clean)) {
    const sep = clean.includes("\\") ? "\\" : "/";
    return `${clean.slice(0, 2)}${sep}`;
  }
  if (/^\\\\[^\\/]+\\[^\\/]+$/.test(clean)) {
    return clean;
  }
  const idx = Math.max(clean.lastIndexOf("/"), clean.lastIndexOf("\\"));
  if (idx < 0) return ".";
  if (idx === 0) return "/";
  const prefix = clean.slice(0, idx);
  if (/^[a-zA-Z]:$/.test(prefix)) {
    const sep = clean[idx];
    return `${prefix}${sep}`;
  }
  return prefix;
}

export function pathExtName(p: string): string {
  const base = pathBaseName(p);
  const dotIdx = base.lastIndexOf(".");
  if (dotIdx <= 0) return "";
  return base.slice(dotIdx);
}

export function pathJoin(dir: string, child: string): string {
  const sep = isWindowsPath(dir) && dir.includes("\\") ? "\\" : "/";
  const base = dir.replace(/[\\/]+$/, "");
  const next = child.replace(/^[\\/]+/, "");
  if (!base) return `${sep}${next}`;
  return `${base}${sep}${next}`;
}

export function pathTailSegments(p: string, count = 2): string {
  const clean = stripTrailingSeparators((p || "").trim());
  if (!clean) return "";
  const segs = clean.split(/[\\/]+/).filter(Boolean);
  return segs.slice(-count).join("/");
}

export function toFileUri(filePath: string): string {
  if (!filePath || isUnsafeRemotePath(filePath)) return "";
  const unwrapped = unwrapFileUri(filePath);
  if (!unwrapped || isUncOrDevicePath(unwrapped)) return "";

  // Windows drive path: C:\Users\Jane Doe\a.ts -> file:///C:/Users/Jane%20Doe/a.ts
  if (/^[a-zA-Z]:(?:[\\/]|$)/.test(unwrapped)) {
    const drive = unwrapped.slice(0, 2);
    const rest = unwrapped
      .slice(2)
      .split(/[\\/]+/)
      .filter(Boolean)
      .map((s) => encodeURIComponent(s))
      .join("/");
    return rest ? `file:///${drive}/${rest}` : `file:///${drive}/`;
  }

  // POSIX path: /Users/jane/My App/a.ts -> file:///Users/jane/My%20App/a.ts
  const norm = unwrapped.replace(/\\/g, "/");
  const encoded = norm
    .split("/")
    .map((seg, i) => (i === 0 && seg === "" ? "" : encodeURIComponent(seg)))
    .join("/");
  return encoded.startsWith("/") ? `file://${encoded}` : `file:///${encoded}`;
}
