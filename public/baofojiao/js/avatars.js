/* Vector portraits (no emojis). Each returns an SVG string.
   Soft, flat illustration style that sits well on the painted classroom. */
(function () {
  const SKIN = "#F6D5BD", SKIN_SH = "#E9B99A", BLUSH = "#F2A0A8", INK = "#3A2C28";

  function face(opts = {}) {
    const eyeY = opts.eyeY || 62;
    const worried = opts.worried;
    const brows = opts.brows || "#3A2C28";
    return `
      <rect x="51" y="78" width="18" height="16" rx="6" fill="${SKIN_SH}"/>
      <ellipse cx="60" cy="60" rx="23" ry="26" fill="${SKIN}"/>
      <ellipse cx="44" cy="70" rx="5" ry="3" fill="${BLUSH}" opacity=".55"/>
      <ellipse cx="76" cy="70" rx="5" ry="3" fill="${BLUSH}" opacity=".55"/>
      <ellipse cx="51" cy="${eyeY}" rx="3.2" ry="4.2" fill="${INK}"/>
      <ellipse cx="69" cy="${eyeY}" rx="3.2" ry="4.2" fill="${INK}"/>
      <circle cx="52.2" cy="${eyeY - 1.6}" r="1.2" fill="#fff"/>
      <circle cx="70.2" cy="${eyeY - 1.6}" r="1.2" fill="#fff"/>
      ${worried
        ? `<path d="M45 ${eyeY - 9} L55 ${eyeY - 11}" stroke="${brows}" stroke-width="2.2" stroke-linecap="round"/>
           <path d="M75 ${eyeY - 9} L65 ${eyeY - 11}" stroke="${brows}" stroke-width="2.2" stroke-linecap="round"/>
           <path d="M54 76 q3 -3 6 0 q3 3 6 0" stroke="#B85F68" stroke-width="2" fill="none" stroke-linecap="round"/>`
        : `<path d="M46 ${eyeY - 10} q5 -3 10 0" stroke="${brows}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
           <path d="M64 ${eyeY - 10} q5 -3 10 0" stroke="${brows}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
           <path d="M55 75 q5 ${opts.smirk ? 3 : 4} 10 ${opts.smirk ? -1 : 0}" stroke="#B85F68" stroke-width="2.2" fill="none" stroke-linecap="round"/>`}
      <path d="M60 64 q-2 5 1 6" stroke="${SKIN_SH}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
  }

  function body(main, shade, collar = "#FFFBF2") {
    return `
      <path d="M22 120 C24 98 38 90 60 90 C82 90 96 98 98 120 Z" fill="${main}"/>
      <path d="M22 120 C24 104 30 97 38 94 L40 120 Z" fill="${shade}" opacity=".55"/>
      <path d="M48 90 L60 102 L72 90 L66 88 L60 95 L54 88 Z" fill="${collar}"/>`;
  }

  const wrap = (bg, inner) =>
    `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" role="img">
       <defs><clipPath id="c"><circle cx="60" cy="60" r="60"/></clipPath></defs>
       <g clip-path="url(#c)"><rect width="120" height="120" fill="${bg}"/>${inner}</g></svg>`;

  const A = {
    girl() {
      const H = "#3B2723", HL = "#5C3F37";
      return wrap("#FCE3D3", `
        ${body("#9DC3A3", "#7DA887")}
        <circle cx="60" cy="22" r="11" fill="${H}"/>
        <path d="M53 18 q5 -5 11 -2" stroke="${HL}" stroke-width="2" fill="none"/>
        <path d="M34 62 C32 36 44 28 60 28 C76 28 88 36 86 62 L88 86 C84 90 78 90 76 86 L76 60 L44 60 L44 86 C42 90 36 90 32 86 Z" fill="${H}"/>
        ${face()}
        <path d="M36 52 C36 36 46 32 60 32 C74 32 84 36 84 52 C80 46 74 44 70 48 C66 44 60 44 56 48 C52 44 44 44 36 52 Z" fill="${H}"/>
        <path d="M44 38 q12 -6 30 0" stroke="${HL}" stroke-width="2" fill="none" opacity=".8"/>`);
    },
    boy() {
      const H = "#4A3226";
      return wrap("#DCE8F4", `
        ${body("#E3B868", "#C99C4C")}
        <path d="M36 58 C34 40 44 32 60 32 C76 32 86 40 84 58 L82 66 L38 66 Z" fill="${H}"/>
        ${face({ eyeY: 63 })}
        <path d="M37 48 C38 28 50 22 60 22 C70 22 82 28 83 48 Z" fill="#6F8FB5"/>
        <path d="M44 30 q8 -5 16 -4" stroke="#A9C1DC" stroke-width="3" fill="none" stroke-linecap="round"/>
        <path d="M30 48 Q60 40 90 48 L90 53 Q60 46 30 53 Z" fill="#4E6F96"/>
        <circle cx="60" cy="22" r="2.5" fill="#4E6F96"/>
        <path d="M38 53 l4 8 l3 -7 l4 6 l3 -7" stroke="${H}" stroke-width="3" fill="none" stroke-linejoin="round"/>
        <path d="M82 53 l-4 8 l-3 -7" stroke="${H}" stroke-width="3" fill="none" stroke-linejoin="round"/>`);
    },
    teacher() {
      const H = "#2E2220";
      return wrap("#D9E5F2", `
        ${body("#6F92B8", "#4E7299")}
        <path d="M33 64 C30 34 44 26 60 26 C76 26 90 34 87 64 L89 92 C84 96 78 94 77 88 L77 60 L43 60 L43 88 C42 94 36 96 31 92 Z" fill="${H}"/>
        ${face()}
        <path d="M36 54 C36 34 48 30 62 30 C76 30 84 36 84 50 C72 50 58 46 50 38 C46 44 42 50 36 54 Z" fill="${H}"/>
        <g fill="none" stroke="#3A2C28" stroke-width="2">
          <rect x="42" y="55" width="16" height="13" rx="5"/>
          <rect x="62" y="55" width="16" height="13" rx="5"/>
          <path d="M58 61 h4"/>
        </g>`);
    },
    top() {
      const H = "#5A3A28";
      return wrap("#FBE0D6", `
        ${body("#E0896A", "#C06B4D")}
        <path d="M36 60 C34 38 46 30 60 30 C74 30 86 38 84 60 L80 62 L40 62 Z" fill="${H}"/>
        ${face({ smirk: true })}
        <path d="M36 54 C34 34 46 28 60 28 C76 28 86 36 84 50 C72 46 60 42 52 36 C48 42 42 48 36 54 Z" fill="${H}"/>
        <path d="M52 34 C60 38 72 42 82 46" stroke="#86603F" stroke-width="2" fill="none" opacity=".8"/>`);
    },
    classmate() {
      const H = "#7A5A3E";
      return wrap("#E3F0E2", `
        ${body("#8FBF97", "#6FA07A")}
        <path d="M60 101 v12 M54 99 v10" stroke="#FFFBF2" stroke-width="2" stroke-linecap="round"/>
        <path d="M35 60 C33 38 45 30 60 30 C75 30 87 38 85 60 L82 62 L38 62 Z" fill="${H}"/>
        ${face({ worried: true, brows: "#56402B" })}
        <path d="M34 52 L38 30 L44 40 L48 22 L54 36 L60 18 L66 34 L72 20 L76 38 L82 28 L86 52 C80 46 74 48 70 44 C66 48 58 48 54 44 C48 48 40 46 34 52 Z" fill="${H}"/>
        <path d="M88 44 q4 6 0 9 q-4 -3 0 -9 Z" fill="#9FD3F0"/>`);
    },
  };

  const img = (f, alt) => () => `<img src="images/${f}.svg" alt="${alt}" draggable="false">`;
  window.AVATARS = {
    girl: img("girl", "Girl"), boy: img("boy", "Boy"),
    teacher: img("teacher", "陈老师"), top: img("top", "小卷"), classmate: img("classmate", "小迷"),
  };
  window.VECTOR_AVATARS = A;
  window.CHAR_INFO = {
    "陈老师": { key: "teacher", role: "Teacher", color: "var(--teacher)" },
    "小卷": { key: "top", role: "Top student", color: "var(--top)" },
    "小迷": { key: "classmate", role: "Classmate", color: "var(--classmate)" },
  };
})();
