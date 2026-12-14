(function (root) {
  'use strict';
  const CRD = root.CRD ??= {};
  const colors = Object.freeze({
    M1: '#cf1968', M2: '#215dc4', M3: '#172c42', M4: '#087655',
    M5: '#ad6900', M6: '#905020', M7: '#723abb', death: '#ed3030',
    gray: '#496076', teal: '#007976', hostile: '#c73132'
  });

  const symbols = {
    marriage: ['Vợ chồng', 'M1', 23],
    marriage_separated: ['Ly thân', 'M1', 23],
    marriage_divorced: ['Ly hôn', 'M1', 30],
    engagement: ['Đính hôn', 'M1', 26],
    betrothal: ['Hôn ước', 'M1'],
    betrothal_cancelled: ['Hủy hôn ước', 'M1'],
    heart: ['Yêu nhau', 'M1'],
    former_love: ['Từng yêu nhau', 'M1'],
    coparent: ['Có con chung, quan hệ chưa rõ', 'gray'],
    biological: ['Con ruột', 'M2'],
    adoptive: ['Con nuôi', 'M2'],
    outside: ['Con ngoài hôn nhân', 'M2'],
    uncertain: ['Huyết thống chưa xác nhận', 'M2'],
    birth: ['Cùng lần sinh', 'M2'],
    cousin: ['Anh em họ', 'M2', 34],
    sibling_unknown: ['Anh em chưa rõ loại', 'M2', 26],
    sibling_full: ['Anh em cùng cha mẹ', 'M2', 26],
    sibling_half: ['Anh em chỉ chung cha hoặc mẹ', 'M2', 26],
    sibling_adoptive: ['Anh em nuôi', 'M2', 26],
    guardian: ['Giám hộ', 'teal'],
    slashes: ['Tuyệt giao bạn bè', 'M4'],
    collaboration: ['Cộng tác', 'M4', 21],
    ally: ['Đồng minh', 'M4', 18],
    companion: ['Đồng hành', 'M4', 19],
    benefactor: ['Ân nhân', 'M4'],
    enemy: ['Kẻ thù', 'hostile'],
    rival: ['Đối thủ', 'hostile'],
    teach: ['Sư đồ', 'M5'],
    heir: ['Đệ tử chân truyền', 'M5'],
    schoolmate: ['Đồng môn', 'M5'],
    sworn: ['Kết nghĩa', 'M4'],
    sworn_ended: ['Tuyệt giao sau kết nghĩa', 'M4'],
    founder: ['Sáng lập', 'M6'],
    leader: ['Lãnh đạo', 'M6'],
    former_member: ['Cựu thành viên', 'M6'],
    superior: ['Cấp trên', 'M6'],
    master: ['Chủ tớ', 'M6'],
    supervise: ['Giám sát', 'M6', 17],
    protect: ['Bảo hộ', 'M6'],
    control: ['Kiểm soát', 'M6'],
    split: ['Phân thân và hợp thể', 'M7'],
    reincarnate: ['Chuyển sinh', 'M7'],
    create: ['Sáng tạo', 'M7'],
    copy: ['Sao chép', 'M7'],
    common_origin: ['Đồng nguyên', 'M7', 18],
    identity: ['Đồng nhất bản thể', 'M7'],
    inhabit: ['Nhập thể', 'M7'],
    possess: ['Đoạt xá', 'M7'],
    parasite: ['Ký sinh', 'M7'],
    symbiosis: ['Cộng sinh', 'M7'],
    seal: ['Phong ấn', 'M7'],
    pact: ['Khế ước', 'M7', 17],
    curse: ['Nguyền rủa', 'M7'],
    summon: ['Triệu hồi', 'M7'],
    empower: ['Ban sức mạnh', 'M7'],
    lifelink: ['Liên kết sinh mệnh', 'M7', 24],
    death: ['Đã chết', 'death'],
    gap: ['Trung gian không tường minh', 'gray'],
    unknown: ['Chưa rõ danh tính', 'gray']
  };
  function symbolInfo(kind) {
    const value = symbols[kind];
    return value && { kind, label: value[0], color: colors[value[1]], halfWidth: value[2] ?? 14 };
  }
  const labels = {
    birth: 'Cùng lần sinh', friend: 'Bạn bè', acquaintance: 'Quen biết', role: 'Vai trò tổ chức và quyền lực',
    member: 'Thành viên', undercover: 'Nằm vùng', bridge: 'Nối qua thế hệ',
    neutral: 'Gom nhánh nghi vấn', split: 'Phân thân', merge: 'Hợp thể',
    reversible: 'Phân thân và nhập lại', character: 'Nhân vật',
    organization: 'Tổ chức', branch: 'Chi nhánh'
  };
  const directional = new Set([
    'crush', 'guardian', 'benefactor', 'hostile', 'teach', 'role', 'reincarnate', 'create',
    'copy', 'inhabit', 'possess', 'parasite', 'seal', 'bind', 'curse', 'summon',
    'empower', 'life_dependency', 'split', 'merge', 'reversible', 'mutual_crush'
  ]);

  function appearance(edge) {
    const options = edge.options || {};
    const kind = edge.kind;
    const state = options.state==='ended' ? ({marriage:'divorced',betrothal:'cancelled',teach:'severed'}[kind] || 'ended') : options.state;
    const roleEnded=role=>state==='ended'||options.endedRoles?.includes(role);
    let color = colors[edge.module] || colors.gray;
    let dash = false;
    let double = false;
    let label = labels[kind] || symbolInfo(kind)?.label;
    const marks = [];
    function add(kind, overrides = {}) {
      marks.push({ ...symbolInfo(kind), ...overrides, kind, color: overrides.color || color });
    }
    switch (kind) {
      case 'marriage':
        double = true;
        add(state === 'divorced' ? 'marriage_divorced' : state === 'separated' ? 'marriage_separated' : 'marriage');
        break;
      case 'engagement':
        double = true;
        add('engagement');
        break;
      case 'betrothal':
        dash = true;
        add(state === 'cancelled' ? 'betrothal_cancelled' : 'betrothal');
        break;
      case 'love':
      case 'affair':
      case 'crush':
      case 'mutual_crush':
        dash = kind === 'affair';
        add('heart', { label: { love: 'Yêu nhau', affair: 'Tình nhân', crush: 'Yêu đơn phương', mutual_crush: 'Song phương thầm mến' }[kind] });
        break;
      case 'former_love':
        add(kind);
        break;
      case 'coparent':
        color = colors.gray;
        add(kind);
        break;
      case 'acquaintance':
      case 'neutral':
        color = colors.gray;
        break;
      case 'guardian':
        color = colors.teal;
        add(kind);
        break;
      case 'sibling':
        add('sibling_' + (options.kind || 'unknown'));
        break;
      case 'friend':
        if (state === 'ended') add('slashes');
        break;
      case 'enemy':
      case 'hostile':
      case 'rival':
        color = colors.hostile;
        add(kind === 'hostile' ? 'enemy' : kind, kind === 'hostile' ? { label: 'Thù địch một phía' } : {});
        break;
      case 'sworn':
        color = colors.M4;
        add(state === 'ended' ? 'sworn_ended' : 'sworn');
        break;
      case 'teach':
        dash = state === 'severed';
        add('teach');
        if (options.heir === 'yes') add('heir');
        if (dash) add('slashes', { label: 'Đoạn tuyệt sư đồ' });
        break;
      case 'role':
        dash = (options.roles || []).includes('undercover');
        for (const role of options.roles || []) {
          if (roleEnded(role) && !symbols[role]) add('slashes',{label:labels[role]+' đã kết thúc'});
          else if(symbols[role])add(role,{ended:role!=='former_member'&&!!roleEnded(role)});
        }
        if (!marks.length) label = dash ? labels.undercover : labels.member;
        break;
      case 'split':
      case 'merge':
      case 'reversible':
        add('split', { label });
        break;
      case 'bind':
      case 'life_dependency':
        add(kind === 'bind' ? 'pact' : 'lifelink', { label: kind === 'bind' ? 'Khế ước một chiều' : 'Liên kết sinh mệnh một chiều', ended: state === 'ended' });
        break;
      default:
        if (symbols[kind]) add(kind, { ended: state === 'ended' });
        break;
    }
    if (state==='ended' && !['role','sworn','friend'].includes(kind)) {
      if (!marks.length) add('slashes',{label:label+' đã kết thúc'});
      else for(const mark of marks)mark.ended=true;
    }
    const roleLabel = kind === 'role' && (options.roles || [])
      .map(role => (symbols[role]?.[0] || labels[role])+(roleEnded(role)&&role!=='former_member'?' đã kết thúc':''))
      .filter(Boolean).join(' + ');
    return {
      color, dash, double, startArrow: kind === 'reversible' || kind === 'mutual_crush',
      endArrow: directional.has(kind), marks, label: roleLabel || (marks[0]?.label || label || 'Quan hệ')+(marks[0]?.ended?' đã kết thúc':'')
    };
  }

  const escape = (value) => String(value ?? '').replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]|[\ufffe\uffff]/g, '\uFFFD').replace(/[&<>"'\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,
    ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[ch] ?? '\uFFFD');
  const number = (value) => Number.isFinite(Number(value)) ? Math.round(Number(value) * 1000) / 1000 : 0;
  const attrs = (values) => Object.entries(values).filter(([, value]) => value != null)
    .map(([key, value]) => ' ' + key + '="' + escape(value) + '"').join('');
  const element = (tag, values = {}, inner) =>
    '<' + tag + attrs(values) + (inner == null ? '/>' : '>' + inner + '</' + tag + '>');
  const group = (inner, values) => element('g', values, inner);
  const line = (x1, y1, x2, y2, extra) => element('line', { x1, y1, x2, y2, ...extra });
  const path = (d, extra) => element('path', { d, ...extra });
  const circle = (cx, cy, r, extra) => element('circle', { cx, cy, r, ...extra });
  const rect = (x, y, width, height, extra) => element('rect', { x, y, width, height, ...extra });
  const text = (x, y, value, extra) => element('text', { x, y, ...extra }, escape(value));
  const polygon = (points, extra) => element('polygon', { points, ...extra });
  const polyline = (points, extra) => element('polyline', {
    points: points.map(([x, y]) => number(x) + ',' + number(y)).join(' '), ...extra
  });
  const noStroke = { stroke: 'none' };
  const cross = (x, y, w, h, extra) => line(x, y, x + w, y + h, extra) + line(x, y + h, x + w, y, extra);
  const slash = (x = 0) => line(x - 8, 11, x + 8, -11);
  const diamond = (w, h, extra) => polygon('0,' + -h + ' ' + w + ',0 0,' + h + ' ' + -w + ',0', extra);
  const shield = () => path('M0 -11 10 -7V0Q10 6 0 12Q-10 6 -10 0V-7Z');
  const inverted = (size, extra) => polygon(-size + ',' + (-size * .65) + ' ' + size + ',' + (-size * .65) + ' 0,' + (size * .8), extra);
  const star = (n, radius, interior, fill) => polygon(Array.from({ length: n * 2 }, (_, i) => {
    const r = i % 2 ? interior : radius;
    const angle = Math.PI * i / n - Math.PI / 2;
    return number(Math.cos(angle) * r) + ',' + number(Math.sin(angle) * r);
  }).join(' '), { fill });

  function hatchCircle(mode) {
    const strokes = [];
    for (let offset = -14; offset <= 14; offset += 4) {
      const center = offset / 2;
      const r = Math.sqrt(9 * 9 / 2 - center * center);
      const end = center + r;
      const start = Math.max(mode === 'half' ? 0 : -10, center - r);
      if (end > start) strokes.push(line(number(start), number(offset - start), number(end), number(offset - end), { 'stroke-width': 1.35 }));
    }
    return circle(0, 0, 10) + strokes.join('');
  }

  function glyph(mark) {
    const color = mark.color;
    const fill = { fill: color };
    const turn = number(mark.angle);
    const rotate = (inner, angle = turn) => angle ? group(inner, { transform: 'rotate(' + angle + ')' }) : inner;
    let body = '';
    switch (mark.kind) {
      case 'marriage':
      case 'marriage_separated':
      case 'marriage_divorced':
      case 'engagement': {
        const distance = mark.kind === 'engagement' ? 20 : mark.kind === 'marriage_divorced' ? 30 : 13;
        body = circle(-distance / 2, 0, 10) + circle(distance / 2, 0, 10);
        if (mark.kind === 'marriage_separated') body += slash();
        body = rotate(body, Math.abs(turn % 180) === 90 ? 90 : 0);
        break;
      }
      case 'betrothal':
      case 'betrothal_cancelled':
        body = diamond(12, 10) + (mark.kind.endsWith('cancelled') ? slash() : '');
        break;
      case 'heart':
        body = path('M0 11C-6 6-13 1-13-5C-13-12-4-14 0-7C4-14 13-12 13-5C13 1 6 6 0 11Z', fill);
        break;
      case 'former_love':
        body = path('M-1-7C-5-14-13-11-13-5C-13 0-9 4-2 10L1 2-4-1Z', { ...fill, ...noStroke }) +
          path('M2-6C6-14 13-11 13-5C13 0 8 6 0 11L4 1-1-2Z', { ...fill, ...noStroke });
        break;
      case 'coparent':
        body = rect(-10, -10, 20, 20) + rect(-2, -2, 4, 4, { ...fill, ...noStroke });
        break;
      case 'biological':
        body = circle(0, 0, 10);
        break;
      case 'adoptive':
      case 'outside':
        body = hatchCircle(mark.kind === 'adoptive' ? 'half' : 'full');
        break;
      case 'uncertain':
        body = circle(0, 0, 10) + path('M-3 -4C-3 -8 4 -8 4 -3C4 -1 0 0 0 2') + circle(0, 5.5, 1.15, { ...fill, ...noStroke });
        break;
      case 'birth':
        body = circle(0, 0, 11) + polygon('0,-5 5,4 -5,4');
        break;
      case 'cousin':
        body = rotate(circle(-23, 0, 9) + circle(23, 0, 9) +
          path('M-14 0H-8 M-3 0H3 M8 0H14', { 'stroke-linecap': 'butt' }));
        break;
      case 'sibling_unknown':
      case 'sibling_full':
      case 'sibling_half':
      case 'sibling_adoptive':
        body = line(-5, 0, 5, 0);
        for (const x of [-14, 14]) body += group(mark.kind.endsWith('adoptive') ? hatchCircle('half') : circle(0, 0, 9), { transform: 'translate(' + x + ' 0)' });
        if (mark.kind === 'sibling_full' || mark.kind === 'sibling_half') body += path('M-14-9V-13H14V-9');
        if (mark.kind === 'sibling_full') body += path('M-14 9V13H14V9');
        break;
      case 'guardian':
      case 'protect':
        body = rotate(shield(), turn - 90);
        break;
      case 'slashes':
      case 'former_member':
        body = rotate(slash(-4) + slash(4));
        break;
      case 'ally':
        // Trace only the outer contour, leaving the overlap free of strokes.
        body = rotate(polygon('-15,-10 -3,-3.684 -3,-10 16,0 -3,10 -3,3.684 -15,10'));
        break;
      case 'collaboration':
        // Keep the handshake upright on horizontal runs in either direction.
        body = rotate(group(
          path('M-18 -7H-13V6H-18ZM18 -7H13V6H18Z') +
          path('M-13 -5L-7 -8Q-4 -9 -1 -7M13 -5L7 -8Q3 -10 0 -7L-6 -1Q-3 2 0 0L3 -2L10 5Q12 7 9 9L7 9M13 4L10 5') +
          path('M4 5L7 8Q8 11 4 11L0 7M3 10Q2 14 -2 11L-5 8M-3 10Q-5 12 -8 9L-13 4'),
          { 'stroke-width': 1.9 }), Math.abs(turn % 180) === 90 ? 90 : 0);
        break;
      case 'companion':
        body = rotate(line(-17, -3.75, 17, -3.75) + line(-17, 3.75, 17, 3.75));
        break;
      case 'supervise':
        body = rotate(path('M-15 0Q0-20 15 0Q0 20-15 0Z') + circle(0, 0, 4.5, { 'stroke-width': 1.6 }));
        break;
      case 'benefactor':
      case 'master':
        body = diamond(10, 9, fill);
        break;
      case 'enemy':
        body = cross(-8, -8, 16, 16);
        break;
      case 'rival':
        body = rotate(path('M-11 -5-5 0-11 5M11-5 5 0 11 5'));
        break;
      case 'teach':
      case 'heir':
        body = rotate(inverted(10, mark.kind === 'heir' ? fill : {}), turn - 90);
        break;
      case 'schoolmate':
        body = polygon('-9,0 0,-10 9,0 0,10') + line(-9, 0, 9, 0);
        break;
      case 'sworn':
      case 'sworn_ended':
        body = diamond(12, 10) + diamond(5.8, 4.8) + (mark.kind.endsWith('ended') ? slash() : '');
        break;
      case 'founder':
        body = rect(-11, -11, 22, 22) + rect(-5, -5, 10, 10);
        break;
      case 'leader':
      case 'superior':
        body = rect(-9, -9, 18, 18, mark.kind === 'leader' ? fill : {});
        break;
      case 'control':
        body = rect(-10, -10, 20, 20) + cross(-5, -5, 10, 10);
        break;
      case 'split':
        body = rotate(rect(-13, -12, 26, 24, { ...fill, rx: 5 }) +
          path('M-7 0H7M0 0 6-6M0 0 6 6', { stroke: '#fff' }));
        break;
      case 'reincarnate':
        body = circle(0, 0, 11) + circle(0, 0, 5.5);
        break;
      case 'create':
        body = star(4, 12, 4.7, color);
        break;
      case 'copy':
        body = rect(-11, -10, 15, 15) + rect(-3, -4, 15, 15);
        break;
      case 'common_origin':
        body = rotate(path('M-14 0H-10M10 0H14M-7 3L0 10L7 3') +
          circle(-7,0,3.2) + circle(7,0,3.2) + circle(0,10,2.7,fill), Math.abs(turn % 180)===90?90:0);
        break;
      case 'identity':
        body = [-6, 0, 6].map(y => line(-10, y, 10, y)).join('');
        break;
      case 'inhabit':
      case 'possess':
        body = rect(-10, -10, 20, 20) + circle(0, 0, 4.6, mark.kind === 'possess' ? fill : {});
        break;
      case 'parasite':
        body = circle(0, 0, 11) + circle(6, 0, 5);
        break;
      case 'symbiosis':
        body = circle(0, 0, 11) + circle(-4, 0, 2.5, fill) + circle(4, 0, 2.5, fill);
        break;
      case 'seal':
        body = polygon('-6,-10 6,-10 12,0 6,10 -6,10 -12,0') + cross(-4, -4, 8, 8);
        break;
      case 'pact':
        body = rotate(rect(-14, -7, 17, 11, { rx: 5.5 }) + rect(-3, -4, 17, 11, { rx: 5.5 }));
        break;
      case 'curse':
        body = star(5, 11, 4.8, color);
        break;
      case 'summon':
        body = circle(0, 0, 11) + polygon('0,-6 5,4 -5,4', fill);
        break;
      case 'empower':
        body = diamond(11, 11) + line(-4, 0, 4, 0) + line(0, -4, 0, 4);
        break;
      case 'lifelink':
        body = rotate(circle(-12, 0, 8) + circle(12, 0, 8) + line(-5, -3, 5, -3) + line(-5, 3, 5, 3),
          Math.abs(turn % 180) === 90 ? 90 : 0);
        break;
      case 'death':
        body = cross(-15, -10, 30, 20, { 'stroke-width': 3.5 });
        break;
      case 'gap':
      case 'unknown':
        body = rect(-15, -10, 30, 20, { rx: 2, fill: mark.kind === 'gap' ? 'url(#' + mark.hatch + ')' : '#fff' });
        break;
    }
    if (mark.ended || ['marriage_divorced','former_love'].includes(mark.kind)) {
      const cut=mark.kind==='marriage_divorced' ? slash(-4)+slash(4) : slash();
      body += group(cut,{stroke:'#fff','stroke-width':5}) + group(cut,{stroke:color,'stroke-width':2.15,'data-termination':'true'});
    }
    return group(body, {
      transform: 'translate(' + number(mark.x) + ' ' + number(mark.y) + ')',
      stroke: color, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-width': 2.15,
      'data-mark': mark.kind, 'data-ended': mark.ended ? 'true' : undefined,
      'data-edge-ids': mark.ids?.join(' ')
    });
  }


  const DEFAULT_FONT = 'system-ui, "Segoe UI", Arial, sans-serif';
  const defaultMeasure = (string, size) => [...String(string ?? '')].reduce((total, ch) => total +
    (/\p{Mark}/u.test(ch) ? 0 : /[MW@]/.test(ch) ? .92 : /[ilI.,' ]/.test(ch) ? .33 : .64) * size, 0);

  const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('vi', { granularity: 'grapheme' }) : null;
  function wrap(string, width, size, measure) {
    const all = [];
    for (const paragraph of String(string ?? '').split('\n')) {
      let row = '';
      for (const word of paragraph.trim().split(/\s+/)) {
        if (!word) continue;
        if (measure(row ? row + ' ' + word : word, size) <= width) {
          row += (row ? ' ' : '') + word;
          continue;
        }
        if (row) all.push(row);
        row = '';
        const units = segmenter ? Array.from(segmenter.segment(word), item => item.segment) : Array.from(word);
        for (const ch of units) {
          if (row && measure(row + ch, size) > width) {
            all.push(row);
            row = '';
          }
          row += ch;
        }
      }
      if (row) all.push(row);
    }
    return all;
  }
  function safePortrait(value) {
    if (typeof value !== 'string' || !/^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/]+={0,2}$/i.test(value)) return '';
    return value;
  }
  function nodeMetrics(node, view = 'standard', config = {}) {
    if (node.kind === 'gap' || node.kind === 'unknown') return { w: 132, h: 48, mainH: 48, lines: [], guise: [], portrait: '' };
    const attributes = node.options || {};
    const measured = config.measureText;
    const measure = measured ? (string, size) => {
      const result = measured(string, size);
      return Number.isFinite(result) ? result : defaultMeasure(string, size);
    } : defaultMeasure;
    const portrait = view !== 'minimal' && (!config.portraitUsable || config.portraitUsable(attributes.portrait, node.id)) ? safePortrait(attributes.portrait) : '';
    const fields = [];
    if (view !== 'minimal' && attributes.title) fields.push({ value: attributes.title, size: 12, type: 'title', height: 16 });
    fields.push({ value: node.name, size: 16, type: 'name', height: 22 });
    if (view === 'detail') {
      const aliases = String(attributes.alias || '').split('\n').filter(Boolean);
      if (aliases.length) fields.push({ value: aliases.map(value => '(' + value + ')').join(' '), size: 12, type: 'detail', height: 17 });
      if (attributes.real && attributes.real !== node.name) fields.push({ value: attributes.real, size: 12, type: 'detail', height: 17 });
      const other = [attributes.gender, attributes.age != null ? attributes.age + ' tuổi' : '', attributes.species, attributes.job].filter(Boolean);
      if (other.length) fields.push({ value: other.join(' · '), size: 12, type: 'detail', height: 17 });
    }
    const guise = view === 'detail' ? wrap(attributes.guise, 288, 12, measure) : [];
    const lines = fields.flatMap(({ value, size, type, height }) =>
      wrap(value, portrait ? 234 : 288, size, measure).map(value => ({ value, size, type, height })));
    const textW = Math.max(0, ...lines.map(row => measure(row.value, row.size)));
    const guiseW = Math.max(0, ...guise.map(row => measure(row, 12)));
    const w = Math.ceil(Math.max(132, textW + (portrait ? 86 : 32), guiseW + 32));
    const mainH = Math.max(portrait ? 70 : 48, lines.reduce((sum, row) => sum + row.height, 0) + 20);
    const h = mainH + (guise.length ? 14 + guise.length * 18 : 0);
    return { w, h, mainH, lines, guise, portrait };
  }

  function deathMark(target, portrait = false) {
    return group(cross(target.x, target.y, target.w, target.h), {
      stroke: colors.death, 'stroke-width': 3.5, 'data-mark': 'death',
      'data-death-target': portrait ? 'portrait' : 'box'
    });
  }

  function drawBox(node, hatch, view) {
    const { x, y, w, h, id, kind } = node;
    const metadata = { 'data-node-id': id, 'data-cluster': node.cluster?.number, 'data-id': id, 'data-kind': kind, 'data-line': node.line, tabindex: 0, role: 'button' };
    const title = element('title', {}, escape(node.familyHint || node.name || (kind === 'gap' ? labels.bridge : symbols.unknown[0])));
    if (kind === 'gap' || kind === 'unknown') {
      const blank = rect(x, y, w, h, {
        rx: 8, fill: kind === 'gap' ? 'url(#' + hatch + ')' : '#fff', stroke: colors.gray, 'stroke-width': 2
      });
      return group(title + blank + (kind === 'unknown' && node.status === 'dead' ? deathMark({ x, y, w, h }) : ''), metadata);
    }
    const fallback = !node.lines ? nodeMetrics(node, view) : node;
    const mainH = node.mainH ?? Math.min(h, fallback.mainH);
    const portrait = safePortrait(fallback.portrait);
    const allLines = fallback.lines || [];
    const guise = fallback.guise || [];
    const textX = x + (w + (portrait ? 60 : 0)) / 2;
    let rowY = y + (mainH - allLines.reduce((sum, row) => sum + row.height, 0)) / 2;
    let content = title + rect(x, y, w, mainH, { fill: colors.M3, rx: 8 });
    if (!portrait && node.status === 'dead') content += deathMark({ x, y, w, h: mainH });
    const photo = { x: x + 10, y: y + (mainH - 50) / 2, w: 50, h: 50 };
    if (portrait) content += element('image', {
      href: portrait, x: photo.x, y: photo.y, width: photo.w, height: photo.h,
      preserveAspectRatio: 'xMidYMid slice', 'data-portrait': 'true'
    });
    for (const row of allLines) {
      content += text(textX, rowY + row.height / 2, row.value, {
        fill: row.type === 'name' ? '#fff' : '#cbd9e7', 'font-size': row.size,
        'font-weight': row.type !== 'detail' ? 700 : 400, 'text-anchor': 'middle',
        'dominant-baseline': 'central', 'data-node-text': row.type
      });
      rowY += row.height;
    }
    if (guise.length) {
      content += rect(x, y + mainH, w, h - mainH, {
        rx: 5, stroke: colors.gray, 'stroke-width': 1.4, 'stroke-dasharray': '5 4', fill: '#eef3f8',
        'data-guise': 'true'
      });
      guise.forEach((value, i) => {
        content += text(x + w / 2, y + mainH + 16 + i * 18, value, {
          fill: colors.M3, 'font-size': 12, 'text-anchor': 'middle', 'dominant-baseline': 'central'
        });
      });
    }
    for (const mark of node.marks || []) content += glyph({ ...symbolInfo(mark.kind), ...mark, hatch });
    if (portrait && node.status === 'dead') content += deathMark(photo, true);
    return group(content, { ...metadata, 'data-edge-ids': node.roleIds?.join(' ') || undefined });
  }

  function arrow(tip, previous, color, extra = {}) {
    const dx = Math.sign(tip[0] - previous[0]);
    const dy = Math.sign(tip[1] - previous[1]);
    const [x, y] = tip;
    const [bx, by] = [x - 11 * dx, y - 11 * dy];
    return polyline([[bx - 5 * dy, by + 5 * dx], tip, [bx + 5 * dy, by - 5 * dx]], {
      fill: 'none', stroke: color, 'stroke-width': 2.5, 'stroke-linejoin': 'round', ...extra
    });
  }
  function parts(points) {
    const result = [];
    for (let index = 1; index < points.length; index++) {
      const a = points[index - 1], b = points[index];
      const dx = Math.sign(b[0] - a[0]), dy = Math.sign(b[1] - a[1]);
      const length = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
      if (length && !(dx && dy)) result.push({ a, b, dx, dy, length, cuts: [] });
    }
    return result;
  }
  function pointOn(part, distance) {
    return [part.a[0] + distance * part.dx, part.a[1] + distance * part.dy];
  }
  function distanceOn(part, point) {
    return (point[0] - part.a[0]) * part.dx + (point[1] - part.a[1]) * part.dy;
  }
  function contains(part, point, inset = 0) {
    const distance = distanceOn(part, point);
    return distance >= inset && distance <= part.length - inset &&
      Math.abs(pointOn(part, distance)[0] - point[0]) < .01 &&
      Math.abs(pointOn(part, distance)[1] - point[1]) < .01;
  }
  function cutSegment(segment, position, radius, reason) {
    segment.cuts.push({ from: Math.max(0, position - radius), to: Math.min(segment.length, position + radius), reason });
  }
  function visibleSpans(segment) {
    const visible = [];
    let current = 0;
    for (const { from, to } of [...segment.cuts].sort((a, b) => a.from - b.from)) {
      if (from > current) visible.push([current, from]);
      current = Math.max(to, current);
    }
    if (current < segment.length) visible.push([current, segment.length]);
    return visible;
  }
  function explicitMarkers(route, important, defaults, hatch) {
    if (route.marks) return route.marks.map(mark => {
      const segment = important.find(segment => contains(segment, [mark.x, mark.y]));
      const angle = segment ? Math.atan2(segment.dy, segment.dx) * 180 / Math.PI : 0;
      // Teaching symbols follow the wire at the mark, including before a bend.
      const followsWire = mark.kind === 'teach' || mark.kind === 'heir';
      return { ...symbolInfo(mark.kind), ...mark, angle: followsWire ? angle : (mark.angle ?? angle), color: mark.color || route.color || defaults.color, hatch };
    });
    const longest = important.reduce((a, b) => a && a.length >= b.length ? a : b, null);
    if (!longest || !defaults.marks.length) return [];
    const needed = defaults.marks.reduce((width, mark) => width + 2 * mark.halfWidth + 10, -10);
    let along = (longest.length - needed) / 2;
    return defaults.marks.map(mark => {
      const distance = along + mark.halfWidth;
      along += 2 * mark.halfWidth + 10;
      const [x, y] = pointOn(longest, distance);
      return { ...mark, x, y, angle: Math.atan2(longest.dy, longest.dx) * 180 / Math.PI, hatch };
    });
  }

  function markTrim(mark, segment, double) {
    const ringDistance = { marriage: 13, marriage_separated: 13, marriage_divorced: 30, engagement: 20 }[mark.kind];
    if (ringDistance) {
      const size = ringDistance / 2 + Math.sqrt(100 - (double ? 9 : 0));
      return [size, size];
    }
    if (['slashes', 'former_member', 'enemy'].includes(mark.kind)) return null;
    const centered = {
      coparent: [10, 10], biological: [10, 10], adoptive: [10, 10], outside: [10, 10],
      uncertain: [10, 10], birth: [11, 11], summon: [11, 11], symbiosis: [11, 11],
      parasite: [11, 11], reincarnate: [11, 11], betrothal: [12, 10],
      betrothal_cancelled: [12, 10], benefactor: [10, 9], master: [10, 9], founder: [11, 11],
      leader: [9, 9], superior: [9, 9], control: [10, 10], inhabit: [10, 10],
      possess: [10, 10], empower: [11, 11], seal: [12, 10], schoolmate: [9, 10],
      sworn: [12, 10], sworn_ended: [12, 10], cousin: [32, 32], sibling_unknown: [23, 0],
      sibling_full: [23, 13], sibling_half: [23, 13], sibling_adoptive: [24, 0],
      collaboration: [18, 18], companion: [17, 17], supervise: [15, 15], lifelink: [20, 20], common_origin: [14, 14], identity: [10, 6], split: [13, 13]
    }[mark.kind];
    if (centered) {
      const size = centered[segment.dx ? 0 : 1];
      return [size, size];
    }
    let physical;
    if (mark.kind === 'teach' || mark.kind === 'heir') return [6.5, 8];
    else if (mark.kind === 'heart') physical = segment.dx ? [11.58, 11.58] : [7, 11];
    else if (mark.kind === 'former_love') physical = segment.dx ? [10.75, 10.75] : [7, 11];
    else if (mark.kind === 'guardian' || mark.kind === 'protect') return [11, 12];
    else if (mark.kind === 'ally') return [15, 16];
    else if (mark.kind === 'rival') return [11, 11];
    else if (mark.kind === 'pact') return [14, 14];
    else if (mark.kind === 'create') physical = [12, 12];
    else if (mark.kind === 'curse') physical = segment.dx ? [7, 7] : [11, 4.8];
    else if (mark.kind === 'copy') physical = segment.dx ? [11, 12] : [10, 11];
    if (!physical) return [mark.halfWidth || 14, mark.halfWidth || 14];
    return segment.dx < 0 || segment.dy < 0 ? physical.reverse() : physical;
  }
  const near = (a, b) => Math.abs(a - b) < .01;
  const samePoint = (a, b) => near(a[0], b[0]) && near(a[1], b[1]);
  const atEnd = (segment, point) => samePoint(segment.a, point) || samePoint(segment.b, point);
  const declared = (route, point) => (route.junctions || []).some(joint => samePoint(joint, point));
  function isConnection(a, b, ap, bp, point) {
    if (a === b || (a.clusterTree && a.clusterTree===b.clusterTree && atEnd(ap, point) && atEnd(bp, point))) return true;
    if (!(a.ids || []).some(id => (b.ids || []).includes(id))) return false;
    return declared(a, point) || declared(b, point) || atEnd(ap, point) && atEnd(bp, point);
  }
  function cutContact(route, point, radius) {
    for (const part of route.segments) {
      if (!contains(part, point)) continue;
      const offset = distanceOn(part, point);
      if (!part.cuts.some(cut => cut.reason === 'crossing' && near(cut.at, offset))) {
        cutSegment(part, offset, radius, 'crossing');
        part.cuts.at(-1).at = offset;
      }
    }
  }
  function applyCrossingGaps(prepared) {
    const verticals = prepared.flatMap(route => route.segments.filter(part => part.dy).map(part => ({ route, part })))
      .sort((a, b) => a.part.a[0] - b.part.a[0]);
    function firstVertical(x) {
      let from = 0, to = verticals.length;
      while (from < to) {
        const middle = (from + to) >> 1;
        if (verticals[middle].part.a[0] < x) from = middle + 1;
        else to = middle;
      }
      return from;
    }
    const joints = new Map();
    for (const route of prepared) for (const point of route.junctions || []) {
      const key = point.join(',');
      if (!joints.has(key)) joints.set(key, new Set());
      for (const id of route.ids || []) joints.get(key).add(id);
    }
    function priority(route, point) {
      const ids = joints.get(point.join(','));
      if (ids && (route.ids || []).some(id => ids.has(id))) return 2;
      return route.marks?.some(mark => samePoint([mark.x, mark.y], point)) ? 1 : 0;
    }
    function avoidContact(a, b, ap, bp, point) {
      if (isConnection(a, b, ap, bp, point)) return;
      const aPriority = priority(a, point), bPriority = priority(b, point);
      const aEnd = atEnd(ap, point), bEnd = atEnd(bp, point);
      // Keep marked junctions intact. At an independent T contact, lift the terminating wire.
      const lower = aPriority !== bPriority ? (aPriority < bPriority ? a : b)
        : aEnd !== bEnd ? (aEnd ? a : b)
        : (a.index < b.index ? a : b);
      cutContact(lower, point, a.double || b.double ? 8 : 5);
    }
    for (const horizontal of prepared) for (const h of horizontal.segments) {
      if (!h.dx) continue;
      const minX = Math.min(h.a[0], h.b[0]), maxX = Math.max(h.a[0], h.b[0]);
      const y = h.a[1];
      for (let i = firstVertical(minX); i < verticals.length; i++) {
        const { route: vertical, part: v } = verticals[i];
        const x = v.a[0];
        if (x > maxX) break;
        if (!contains(v, [x, y])) continue;
        avoidContact(horizontal, vertical, h, v, [x, y]);
      }
    }

    const endpoints = new Map();
    for (const route of prepared) {
      for (const part of route.segments) for (const point of [part.a, part.b]) {
        const key = (part.dx ? 'h:' : 'v:') + point.join(',');
        if (!endpoints.has(key)) endpoints.set(key, []);
        endpoints.get(key).push({ route, part, point });
      }
    }
    for (const hits of endpoints.values()) {
      for (let i = 0; i < hits.length; i++) for (let j = i + 1; j < hits.length; j++) {
        const a = hits[i], b = hits[j];
        if (a.route === b.route) continue;
        // Collinear endpoints that meet head to head are visually distinct from a continuous wire.
        const inward = ({ part, point }) => (samePoint(part.a, point) ? 1 : -1) * (part.dx || part.dy);
        if (inward(a) !== inward(b)) avoidContact(a.route, b.route, a.part, b.part, a.point);
      }
    }
  }

  function preparedRoutes(routes, edges, hatch) {
    const prepared = routes.map((r, index) => {
      const defaults = appearance(edges.get(r.ids?.[0]) || r);
      const segments = parts(r.points);
      const marks = explicitMarkers(r, segments, defaults, hatch);
      const double = r.double ?? defaults.double;
      for (const mark of marks) {
        for (const segment of segments) {
          const inset = markTrim(mark, segment, double);
          if (!inset) continue;
          const [before, after] = inset;
          const position = distanceOn(segment, [mark.x, mark.y]);
          const [px, py] = pointOn(segment, position);
          if (near(px, mark.x) && near(py, mark.y) && position > -after && position < segment.length + before) {
            segment.cuts.push({ from: Math.max(0, position - before), to: Math.min(segment.length, position + after), reason: 'mark' });
          }
        }
      }
      return { ...defaults, ...r, marks, segments, index };
    });
    applyCrossingGaps(prepared);
    return prepared;
  }
  function getOffset(segment, sign) {
    return [-segment.dy * sign * 3, segment.dx * sign * 3];
  }
  function drawRoute(route, interactive) {
    const { segments, color, dash, double } = route;
    const edgeIds = route.ids || [];
    const common = { stroke: color, fill: 'none', 'stroke-width': 2.5, 'stroke-linejoin': 'round' };
    const strokes = [];
    for (const sign of double ? [-1, 1] : [0]) {
      let distance = 0, current;
      segments.forEach((segment, i) => {
        const offset = getOffset(segment, sign);
        const prior = i && getOffset(segments[i - 1], sign);
        const next = i < segments.length - 1 && getOffset(segments[i + 1], sign);
        const joined = (distance, adj) => {
          const point = pointOn(segment, distance).map((u, axis) => u + offset[axis]);
          if (!adj || !sign) return point;
          return point.map((u, axis) => u + (Math.abs(adj[axis]) !== Math.abs(offset[axis]) ? adj[axis] : 0));
        };
        for (const [from, to] of visibleSpans(segment)) {
          const start = joined(from, from === 0 ? prior : null), end = joined(to, to === segment.length ? next : null);
          const along = distance + from;
          if (current && samePoint(start, current.points.at(-1)) && near(current.end, along)) {
            current.points.push(end);
            current.end = distance + to;
          } else {
            current = { points: [start, end], start: along, end: distance + to };
            strokes.push(current);
          }
        }
        distance += segment.length;
      });
    }
    const wires = strokes.map(stroke => polyline(stroke.points, {
      ...common, 'stroke-dasharray': dash ? '7 5' : undefined,
      'stroke-dashoffset': dash ? -stroke.start : undefined, 'data-wire': 'true'
    })).join('');
    let adornments = '';
    if (segments.length && route.startArrow) {
      const { a, b } = segments[0];
      adornments += arrow(a, b, color, { 'data-arrow': 'start' });
    }
    if (segments.length && route.endArrow) {
      const { a, b } = segments.at(-1);
      adornments += arrow(b, a, color, { 'data-arrow': 'end' });
    }
    for (const [x, y] of route.junctions || []) {
      adornments += circle(x, y, 2.6, { fill: color, 'data-junction': 'true' });
    }
    for (const mark of route.marks || []) adornments += glyph(mark);
    const hit = interactive ? strokes.map(stroke => polyline(stroke.points, {
      stroke: 'transparent', fill: 'none', 'stroke-width': 13, 'data-edge-hit': 'true'
    })).join('') : '';
    const hint = route.familyHint;
    return group((hint ? element('title', {}, escape(hint)) : '') + wires + hit + adornments, interactive ? {
      'data-edge-id': edgeIds[0], 'data-id': edgeIds[0], 'data-edge-ids': edgeIds.join(' '),
      'data-cluster-wire':route.clusterArm?'arm':route.clusterTrunk?'trunk':route.clusterDrop?'leaf':undefined, 'data-crossings': segments.reduce((sum, segment) => sum + segment.cuts.filter(cut => cut.reason === 'crossing').length, 0),
      tabindex: 0, role: 'button', 'aria-label': hint || route.label, 'data-family-hint': hint
    } : {});
  }

  function drawFrame(frame, routes) {
    const { x, y, w, h } = frame;
    const sides = parts([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]]);
    for (const route of routes) for (const segment of route.segments) for (const side of sides) {
      if (side.dx && !segment.dy || side.dy && !segment.dx) continue;
      const point = side.dx ? [segment.a[0], side.a[1]] : [side.a[0], segment.a[1]];
      if (contains(side, point, 5) && contains(segment, point, .01)) cutSegment(side, distanceOn(side, point), 5, 'frame');
    }
    return {
      background: rect(x, y, w, h, { fill: frame.kind === 'branch' ? '#f5f7fa' : '#faf6ef', rx: 6 }),
      outline: group(
        sides.map(side => visibleSpans(side).map(([from, to]) => polyline([pointOn(side, from), pointOn(side, to)], {
          stroke: colors.M6, 'stroke-width': 1.65, 'data-frame-side': 'true'
        })).join('')).join('') +
        text(x + 14, y + 25, frame.name, { fill: colors.M6, 'font-size': 15, 'font-weight': 700 }),
        { 'data-node-id': frame.id, 'data-id': frame.id, 'data-kind': frame.kind, 'data-line': frame.line, tabindex: 0, role: 'button', 'aria-label': frame.name }
      )
    };
  }


  function legendEntries(routes, boxes, frames, lookup) {
    const entries = new Map();
    function add(key, entry) {
      if (!entries.has(key)) entries.set(key, entry);
    }
    for (const route of routes) {
      const facts = (route.legend || (route.ids || []).map(id => lookup.get(id))).filter(Boolean);
      const options = facts.map(edge => ({ edge, style: appearance(edge) }));
      for (const mark of route.marks) {
        const named = options.find(({ style }) => style.marks.some(expected =>
          expected.kind === mark.kind && Boolean(expected.ended) === Boolean(mark.ended)));
        const style = named?.style;
        const match = style?.marks.find(expected => expected.kind === mark.kind);
        const label = match?.label || mark.label || symbolInfo(mark.kind)?.label;
        const undercover = named?.edge.kind === 'role' && named.edge.options.roles?.includes('undercover');
        const raw = {
          kind: mark.kind, color: mark.color, label: label + (mark.ended ? ' đã kết thúc' : '') + (undercover ? ' · Nằm vùng' : ''),
          transformKind: mark.kind === 'split' ? named?.edge.kind : undefined,
          singleSplit: named?.edge.kind === 'split' && named.edge.to?.length === 1,
          dash: route.dash, double: route.double,
          startArrow: mark.kind === 'split' ? style?.startArrow : route.startArrow,
          endArrow: mark.kind === 'split' ? style?.endArrow : route.endArrow,
          ended: mark.ended, halfWidth: mark.halfWidth
        };
        const key = [raw.kind, raw.color, raw.label, raw.dash, raw.double, raw.startArrow, raw.endArrow].join('|');
        add(key, raw);
      }
      if (route.endArrow && !route.marks.length && options.some(({ edge }) => edge.kind === 'teach')) {
        add('teachArrow', { kind: 'wire', color: route.color, label: 'Mũi tên đến đệ tử', endArrow: true });
      }
      for (const { edge, style } of options) {
        if (style.marks.length || route.marks.length || edge.kind === 'role' && !route.endArrow) continue;
        add([style.label, style.color, style.dash, style.startArrow, style.endArrow].join('|'), {
          kind: 'wire', color: style.color, label: style.label, dash: style.dash, double: style.double,
          startArrow: style.startArrow, endArrow: style.endArrow
        });
      }
    }
    for (const box of boxes) {
      if (box.kind === 'gap' || box.kind === 'unknown') add(box.kind, { ...symbolInfo(box.kind), standalone: true });
      if (box.status === 'dead') add('death', { ...symbolInfo('death'), standalone: true });
      if (box.roleIds?.length) add('memberInFrame', { kind: 'memberInFrame', color: colors.M6, label: 'Thành viên trong khung', standalone: true });
    }
    for (const frame of frames) add(frame.kind, { kind: 'frame', label: labels[frame.kind], color: colors.M6, standalone: true });
    return [...entries.values()];
  }

  function drawLegend(entries, x, width, hatch) {
    let y = 49;
    let content = '';
    for (const item of entries) {
      const rows = wrap(item.label, width - 118, 12, defaultMeasure);
      const rowHeight = Math.max(36, rows.length * 15 + 10);
      const symbolY = y + rowHeight / 2;
      let sample;
      if (item.kind === 'memberInFrame') {
        sample = rect(x + 17, symbolY - 12, 67, 24, { fill: '#faf6ef', stroke: item.color, rx: 2 }) +
          rect(x + 32, symbolY - 6, 37, 12, { fill: colors.M3, rx: 3 });
      } else if (item.kind === 'frame') {
        sample = rect(x + 19, symbolY - 11, 63, 22, { fill: '#faf6ef', stroke: item.color, rx: 2 });
      } else if (item.kind === 'split' && !item.singleSplit) {
        // Show the single entity on the left and both branches on the right.
        const joint = [x + 63, symbolY];
        const routes = [{
          ...item, points: [[x + 12, symbolY], joint], marks: [{ ...item, x:x + 39, y:symbolY }],
          startArrow: item.transformKind !== 'split', endArrow: false
        }, ...[-9, 9].map(offset => ({
          ...item, points: [joint, [joint[0], symbolY + offset], [x + 90, symbolY + offset]],
          marks: [], startArrow: false, endArrow: item.transformKind !== 'merge'
        }))];
        sample = preparedRoutes(routes, new Map(), hatch).map(route => drawRoute(route, false)).join('');
      } else if (item.standalone) {
        sample = glyph({ ...item, x: x + 51, y: symbolY, hatch });
      } else {
        const points = [[x + 13, symbolY], [x + 90, symbolY]];
        const route = preparedRoutes([{
          ...item, points, marks: item.kind === 'wire' ? [] : [{ ...item, x: x + 51, y: symbolY }]
        }], new Map(), hatch)[0];
        sample = drawRoute(route, false);
      }
      const label = rows.map((row, index) => text(x + 100, symbolY + (index - (rows.length - 1) / 2) * 15, row, {
        fill: colors.M3, 'font-size': 12, 'dominant-baseline': 'central'
      })).join('');
      content += group(sample + label, { 'data-legend-item': item.kind, 'data-label': item.label });
      y += rowHeight;
    }
    return {
      markup: group(
        rect(x, 0, width, y + 10, { rx: 9, stroke: '#d7e0e9', fill: '#fff' }) +
        text(x + 17, 30, 'Chú giải', { fill: colors.M3, 'font-size': 17, 'font-weight': 700 }) +
        line(x + 17, 41, x + width - 17, 41, { stroke: '#d7e0e9' }) + content,
        { 'data-legend': 'true', 'aria-label': 'Chú giải ký hiệu' }),
      height: y + 10
    };
  }

  let documentSerial = 0;
  function svg(model, layout, options = {}) {
    const hatch = 'crd-hatch-' + (++documentSerial);
    const lookup = new Map((model.edges || []).map(edge => [edge.id, edge]));
    const nodes = new Map((model.nodes || []).map(node => [node.id, node]));
    const boxes = (layout.boxes || []).map(box => ({ ...nodes.get(box.id), ...box }));
    const frames = (layout.frames || []).map(frame => ({ ...nodes.get(frame.id), ...frame }));
    const routes = preparedRoutes(layout.routes || [], lookup, hatch);
    const family = new Map();
    const gender = id => nodes.get(id)?.options?.gender?.trim().toLowerCase();
    for (const path of CRD.generationPaths?.(model) || []) {
      const elder = ({nam:'ông',male:'ông','nữ':'bà',female:'bà'})[gender(path.from)] || 'ông/bà';
      const side = ({nam:' nội',male:' nội','nữ':' ngoại',female:' ngoại'})[gender(path.via)] || '';
      const child = nodes.get(path.to).name;
      const parent = nodes.get(path.via).name || (({ ' nội':'Cha', ' ngoại':'Mẹ' })[side] || 'Cha/mẹ')+' của '+child+' chưa rõ tên';
      const hint = nodes.get(path.from).name+' là '+elder+side+' của '+child+'. '+(nodes.get(path.via).name?'Qua '+parent:parent)+'.';
      for (const key of [path.via,...path.edges]) {
        if (!family.has(key)) family.set(key,new Set());
        family.get(key).add(hint);
      }
    }
    for (const box of boxes) if (box.kind==='unknown' && family.has(box.id)) box.familyHint=[...family.get(box.id)].join(' ');
    for (const route of routes) {
      const hints = new Set((route.ids || []).flatMap(id => [...(family.get(id) || [])]));
      if (hints.size) route.familyHint = 'Con ruột · '+[...hints].join(' ');
    }
    // Parent frames are drawn before the smaller frames they contain.
    const frameParts = [...frames].sort((a, b) => b.w * b.h - a.w * a.h).map(frame => drawFrame(frame, routes));
    const margin = 24, header = options.compact ? 24 : 68;
    const legendItems = options.compact ? [] : legendEntries(routes, boxes, frames, lookup);
    const legend = legendItems.length ? drawLegend(legendItems, layout.width + 28, 300, hatch) : { markup: '', height: 0 };
    const title = model.title || 'Sơ đồ quan hệ';
    const snapshot = !options.compact && model.options?.snapshot;
    const width = Math.max(layout.width + margin * 2 + (legendItems.length ? 328 : 0),
      defaultMeasure(title, 23) + defaultMeasure(snapshot, 13) + margin * 2 + 24, 260);
    const height = Math.max(layout.height, legend.height) + header + margin;
    const hatchPattern = element('defs', {}, element('pattern', {
      id: hatch, width: 5, height: 5, patternUnits: 'userSpaceOnUse'
    }, rect(0, 0, 5, 5, { fill: '#fff' }) + path('M-1 1 1-1M0 5 5 0M4 6 6 4', {
      fill: 'none', stroke: '#93a2b3', 'stroke-width': 1.2
    })));
    const view = options.view || model.options?.view || 'standard';
    const diagram = group(frameParts.map(value => value.background).join('') +
      frameParts.map(value => value.outline).join('') +
      routes.map(route => drawRoute(route, true)).join('') +
      boxes.map(box => drawBox(box, hatch, view)).join('') + legend.markup, { transform: 'translate(' + margin + ' ' + header + ')' });
    return element('svg', {
      xmlns: 'http://www.w3.org/2000/svg', width: number(width), height: number(height),
      viewBox: '0 0 ' + number(width) + ' ' + number(height),
      'font-family': DEFAULT_FONT, 'aria-label': title, 'data-crd': '1.0'
    }, element('title', {}, escape(title)) + hatchPattern +
      rect(0, 0, width, height, { fill: '#fff' }) +
      (options.compact ? '' : text(margin, 39, title, { fill: colors.M3, 'font-size': 23, 'font-weight': 750 })) +
      (snapshot ? text(width - margin, 39, snapshot, { fill: colors.gray, 'font-size': 13, 'text-anchor': 'end' }) : '') +
      diagram);
  }
  function routeMarkup(routes, edges, hatch) {
    const lookup = new Map(edges.map(edge => [edge.id, edge]));
    return preparedRoutes(routes, lookup, hatch).map(route => drawRoute(route, true));
  }
  Object.assign(CRD, { routeMarkup, colors, symbolInfo, appearance, nodeMetrics, svg });
  if (typeof module === 'object' && module.exports) module.exports = { colors, symbolInfo, appearance, nodeMetrics, svg };
})(globalThis);




