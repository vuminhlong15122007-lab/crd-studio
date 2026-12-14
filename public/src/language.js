(function (root) {
  'use strict';

  const CRD = root.CRD ||= {};
  const rules = Object.create(null);
  const enums = values => ({type:'id', values:values.split(' ')});
  const states = values => ({state:enums(values)});
  const add = (module, form, names, fields = {}, defaults = {}) => {
    for (const kind of names.split(' ')) rules[kind] = {module, form, fields, defaults};
  };
  const visibility = {visibility:enums('secret public')};
  add('M1', 'pair', 'marriage', {
    ...visibility, ...states('married separated divorced'), origin:enums('arranged voluntary'),
    affection:enums('mutual one_sided unknown'),
  }, {state:'married'});
  add('M1', 'pair', 'betrothal', {...visibility, ...states('active cancelled')}, {state:'active'});
  add('M1', 'pair', 'engagement love affair mutual_crush former_love', visibility);
  add('M1', 'direct', 'crush', visibility);
  add('M2', 'pair', 'coparent cousin');
  add('M2', 'pair', 'sibling', {kind:enums('unknown full half adoptive'), older:{type:'id'}}, {kind:'unknown'});
  add('M2', 'direct', 'guardian bridge');
  add('M2', 'child', 'biological adoptive uncertain', {via:{type:'id'}});
  add('M2', 'child', 'outside', {via:{type:'id'}, evidence:{type:'string'}});
  add('M2', 'birth', 'birth');
  add('M4', 'pair', 'friend', states('active ended'), {state:'active'});
  add('M4', 'pair', 'acquaintance collaboration ally companion enemy rival');
  add('M4', 'direct', 'benefactor hostile');
  add('M5', 'pair', 'schoolmate');
  add('M5', 'pair', 'sworn', states('active ended'), {state:'active'});
  add('M5', 'direct', 'teach', {...states('active severed'), heir:enums('yes no')}, {state:'active'});
  add('M6', 'role', 'role');
  add('M7', 'pair', 'common_origin identity');
  add('M7', 'pair', 'symbiosis pact lifelink', states('active ended'), {state:'active'});
  add('M7', 'direct', 'reincarnate create copy inhabit possess parasite summon empower');
  add('M7', 'direct', 'seal bind curse life_dependency', states('active ended'), {state:'active'});
  add('M7', 'split', 'split');
  add('M7', 'merge', 'merge');
  add('M7', 'reversible', 'reversible');

  // Ending a relation is independent of its module. Keep legacy spellings valid.
  for (const rule of Object.values(rules)) {
    const values=rule.fields.state?.values ?? ['active'];
    rule.fields={...rule.fields,state:enums([...new Set([...values,'ended'])].join(' '))};
  }
  const roleOrder = ['member', 'founder', 'leader', 'former_member', 'undercover',
    'superior', 'master', 'supervise', 'protect', 'control'];
  const characterFields = Object.fromEntries(['title','real','alias','guise','gender','species','job','portrait']
    .map(name => [name,{type:'string'}]));
  characterFields.age = {type:'uint'};
  const nodeKinds = new Set(['character','unknown','gap','organization','branch']);
  const isFrame = node => ['organization','branch'].includes(node?.kind);
  const isPerson = node => ['character','unknown'].includes(node?.kind);
  const isChild = kind => rules[kind]?.form==='child';
  const isCertain = kind => kind==='biological'||kind==='outside';
  const isUnion = kind => (rules[kind]?.module==='M1' && rules[kind].form==='pair') || kind==='coparent';
  const pairKey = ids => [...ids].sort().join(',');
  const lineOrder = (a,b) => a-b;
  const hints = {
    E01:'Đối chiếu dấu ngoặc, dấu nháy, số đối tượng và toán tử với cú pháp CRD.',
    E02:'Khai báo mỗi ID một lần và dùng đúng loại thực thể được lệnh cho phép.',
    E03:'Dùng từ khóa, kiểu dữ liệu và giá trị trong từ điển CRD.',
    E04:'Kiểm tra lại các ID và hướng liên kết.',
    E05:'Chọn hai hoặc ba người con cùng nhánh sinh học và chưa thuộc lần sinh khác.',
    E06:'Xác nhận căn cứ hoặc chọn đúng neo bằng via.',
    E07:'Chỉ giữ trạng thái đã xác nhận tại mốc đang xem.',
    W01:'Có thể bỏ dòng lặp vì dữ kiện giống nhau đã được ghi nhận.',
    W02:'Bổ sung dữ kiện xác nhận hoặc cập nhật tùy chọn tương ứng.',
  };

  const sections=['characters','organizations','relationships'];
  function sectionOf(entry) {
    if (entry.record==='config') return null;
    if (entry.record==='edge') return 'relationships';
    return ['organization','branch'].includes(entry.kind)?'organizations':'characters';
  }
  // Locations are one-based, exactly like diagnostics and statement spans.
  function insertion(ast,section) {
    const block=ast.blocks[section];
    if (!block) {
      if (Object.keys(ast.blocks).length) throw Error('Thiếu khối '+section+'.');
      return {row:ast.scope.endLine,prefix:''};
    }
    const last=ast.statements.findLast(s=>s.section===section);
    const indent=ast.lines[block.line-1].raw.match(/^\s*/)[0];
    const prefix=last?ast.lines[last.line-1].raw.match(/^\s*/)[0]:indent+'  ';
    return {row:block.endLine,prefix};
  }
  function toBlocks(source) {
    const {ast,diagnostics}=language(source);
    const issue=diagnostics.find(d=>d.severity==='error');
    if(issue)throw Error('Dòng '+issue.line+' · '+issue.message);
    if(Object.keys(ast.blocks).length)return source;
    const output=ast.lines.slice(0,ast.scope.line).map(l=>l.raw);
    const groups=new Map(sections.map(section=>[section,[]]));
    let previous=ast.scope.line;
    for(const entry of ast.statements){
      const target=groups.get(sectionOf(entry))||output;
      for(const line of ast.lines.slice(previous,entry.line)){
        if(line.raw.trim())target.push((target===output?'  ':'    ')+line.raw.trimStart());
      }
      previous=entry.line;
    }
    for(const [section,lines] of groups){
      if(output.length>ast.scope.line)output.push('');
      output.push('  '+section+' {',...lines,'  }');
    }
    output.push(...ast.lines.slice(previous).map(l=>l.raw));
    return output.join(source.includes('\r\n')?'\r\n':'\n');
  }
  Object.assign(CRD,{insertion,toBlocks});

  function language(source) {
    source = String(source ?? '');
    const rows = source.split(/\r\n|\n|\r/);
    const diagnostics = [];
    const ast = {source, title:null, lines:[], statements:[], comments:[], blocks:{}, scope:null};
    const error = (code, token, message, ids = [], hint = hints[code]) => {
      const {line, column} = token;
      diagnostics.push({code, severity:code[0]==='W'?'warning':'error', line, column,
        message, excerpt:rows[line-1] ?? '', ids, hint});
    };
    const model = {title:'', options:{view:'standard'}, nodes:[], edges:[], facts:[]};

    function lex(raw, line) {
      const tokens = [];
      for (let index = line===1 && raw.startsWith('\uFEFF') ? 1 : 0; index < raw.length;) {
        const column = index + 1;
        const token = (type, value, length) => {
        tokens.push({type,value,line,column,raw:raw.slice(index,index+length),endColumn:column+length});
          index += length;
        };
        const rest = raw.slice(index);
        if (/^\s/u.test(rest)) { index++; continue; }
        if (rest[0]==='#') {
          ast.comments.push({line,column,text:rest.slice(1),raw:rest});
          break;
        }
        if (rest[0]==='"') {
          let end = rest.indexOf('"',1);
          if (end<0) end=rest.length;
          else if (rest[end-1]==='\\') end=1;
          for (; end < rest.length && rest[end] !== '"'; end++) if (rest[end]==='\\') end++;
          if (end >= rest.length) {
            error('E01',{line,column},'Chuỗi chưa có dấu nháy đóng.');
            return [];
          }
          const literal = rest.slice(0,end+1);
          try { token('string',JSON.parse(literal),literal.length); }
          catch { error('E01',{line,column},'Chuỗi chứa ký tự thoát hoặc điều khiển sai quy tắc JSON.'); return []; }
          continue;
        }
        const match = /^(<->|->|[{}(),=]|[A-Za-z_][A-Za-z0-9_]*|[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)/.exec(rest);
        if (!match) {
          error('E01',{line,column},'Ký tự hoặc toán tử không hợp lệ.');
          return [];
        }
        const value = match[0];
        const type = /^[A-Za-z_]/.test(value) ? 'id' : /^\d+$/.test(value) ? 'uint'
          : /^[+\-.\d]/.test(value) && value!=='->' ? 'number' : value;
        token(type,value,value.length);
      }
      return tokens;
    }

    const syntaxError = Symbol('syntaxError');
    function cursor(tokens, line) {
      let index = 0;
      const peek = () => tokens[index];
      const location = () => peek() ?? {line,column:rows[line-1].length+1};
      function fail(message, code='E01', at=location()) {
        error(code,at,message);
        throw syntaxError;
      }
      function take(type, value) {
        const next = peek();
        if (!next || next.type!==type || value!==undefined && next.value!==value) {
          const expected = value ?? ({string:'chuỗi trong dấu nháy kép',id:'ID',uint:'số nguyên không âm'}[type] ?? type);
          fail('Cần ' + expected + '.');
        }
        index++;
        return next;
      }
      function list(minimum=2, maximum=Infinity) {
        take('(');
        const values = [take('id')];
        while (peek()?.type===',') { take(','); values.push(take('id')); }
        take(')');
        if (values.length<minimum || values.length>maximum) fail('Số ID trong nhóm không hợp lệ.');
        return values;
      }
      function options(fields, defaults={}) {
        const values = {...defaults};
        const specified = new Set();
        while (peek()) {
          const key = take('id');
          const rule = Object.hasOwn(fields,key.value) && fields[key.value];
          if (!rule || specified.has(key.value)) fail('Tùy chọn không hợp lệ hoặc bị lặp: ' + key.value + '.', 'E03', key);
          specified.add(key.value);
          take('=');
          const next = peek();
          if (!next || next.type!==rule.type || rule.values && !rule.values.includes(next.value)) {
            fail('Giá trị không hợp lệ cho ' + key.value + '.', 'E03');
          }
          index++;
          const value = next.type==='uint' ? Number(next.value) : next.value;
          if (next.type==='uint' && !Number.isSafeInteger(value)) {
            fail('Cần số nguyên không âm trong giới hạn an toàn.','E03',next);
          }
          values[key.value] = value;
        }
        return values;
      }
      function finish() {
        if (peek()?.type==='id' && tokens[index+1]?.type==='=') {
          fail('Lệnh này không nhận tùy chọn '+peek().value+'.','E03');
        }
        if (peek()) fail('Có dữ liệu thừa cuối câu lệnh.');
      }
      return {peek,fail,take,list,options,finish};
    }

    function statement(cursor) {
      const keyword = cursor.take('id');
      const kind = keyword.value;
      const info = {kind, line:keyword.line, column:keyword.column, lines:[keyword.line]};
      const {peek,take,list,options,finish,fail} = cursor;
      if (nodeKinds.has(kind)) {
        const idToken = take('id');
        const name = ['character','organization','branch'].includes(kind) ? take('string').value : '';
        const node = {...info,id:idToken.value,name,options:{},status:'unknown'};
        if (kind==='branch') {
          take('id','in');
          node.parentToken=take('id');
          node.parent=node.parentToken.value;
        }
        if (kind==='unknown') node.options=options({gender:characterFields.gender});
        if (kind==='character' || kind==='organization') node.options=options(kind==='character'?characterFields:{});
        finish();
        return {...node,record:'node',idToken};
      }
      if (kind==='view' || kind==='snapshot') {
        const value = take(kind==='view'?'id':'string');
        if (kind==='view' && !['minimal','standard','detail'].includes(value.value)) fail('Mức hiển thị không hợp lệ.','E03',value);
        finish();
        return {...info,record:'config',value:value.value};
      }
      if (kind==='status') {
        const idToken=take('id');
        const value=take('id');
        if (!['alive','dead','unknown'].includes(value.value)) fail('Trạng thái sinh tử không hợp lệ.','E03',value);
        finish();
        return {...info,record:'status',id:idToken.value,idToken,value:value.value};
      }
      const rule = rules[kind];
      if (!rule) fail('Lệnh chưa được định nghĩa: '+kind+'.','E03',keyword);
      let from = [];
      let to = [];
      let attrs;
      switch (rule.form) {
        case 'pair': from=[take('id')]; to=[take('id')]; break;
        case 'birth': from=list(1); break;
        case 'merge': from=list(); take('->'); to=[take('id')]; break;
        case 'split': case 'reversible':
          from=[take('id')]; take(rule.form==='split'?'->':'<->'); to=list(rule.form==='split'?1:2); break;
        default:
          from=rule.form==='child' && peek()?.type==='(' ? list(2,2) : [take('id')];
          take('->');
          to=[take('id')];
      }
      if (rule.form==='role') {
        const roles=[take('id')];
        while (peek()?.type===',') { take(','); roles.push(take('id')); }
        const found=new Set();
        for (const role of roles) {
          if (!roleOrder.includes(role.value)) fail('Vai trò chưa được định nghĩa: '+role.value+'.','E03',role);
          if (found.has(role.value)) error('W01',role,'Lặp vai trò '+role.value+'.',[from[0].value,to[0].value]);
          found.add(role.value);
        }
        attrs={roles:roleOrder.filter(role => found.has(role)),...options(rule.fields)};
        finish();
      }
      return {...info,record:'edge',module:rule.module,
        from:from.map(token => token.value),to:to.map(token => token.value),
        options:attrs ?? options(rule.fields,rule.defaults), refs:[...from,...to]};
    }

    let block=null;
    for (const [index,raw] of rows.entries()) {
      const line=index+1;
      const tokens=lex(raw,line);
      ast.lines.push({line,raw,tokens});
      if (!tokens.length) continue;
      const reader=cursor(tokens,line);
      try {
        if (!ast.scope) {
          reader.take('id','diagram');
          const title=reader.take('string');
          reader.take('{');
          reader.finish();
          ast.scope={line,column:tokens[0].column,endLine:null};
          ast.title=model.title=title.value;
        } else if (ast.scope.endLine) {
          reader.fail('Tệp chỉ chứa một khối diagram.');
        } else if (reader.peek().type==='}') {
          reader.take('}'); reader.finish();
          if (block) {
            block.endLine=line;
            block=null;
          } else ast.scope.endLine=line;
        } else if (sections.includes(tokens[0].value)) {
          const name=reader.take('id').value;
          reader.take('{'); reader.finish();
          if(block) reader.fail('Không được lồng khối '+name+' trong '+block.name+'.','E01',tokens[0]);
          if(ast.blocks[name]) reader.fail('Khối '+name+' đã được khai báo.','E01',tokens[0]);
          block=ast.blocks[name]={name,line,column:tokens[0].column,endLine:null};
        } else {
          const parsed=statement(reader);
          ast.statements.push({...parsed,section:block?.name??null,endColumn:tokens.at(-1).endColumn});
        }
      } catch (cause) { if (cause!==syntaxError) throw cause; }
    }
    if (!ast.scope) error('E01',{line:1,column:1},'Thiếu khối diagram.');
    else if (!ast.scope.endLine) error('E01',{line:rows.length,column:rows.at(-1).length+1},'Thiếu dấu } đóng khối diagram.');

    if(block)error('E01',block,'Thiếu dấu } đóng khối '+block.name+'.');
    if(Object.keys(ast.blocks).length){
      for(const name of sections)if(!ast.blocks[name])
        error('E01',ast.scope,'Thiếu khối '+name+'. Có thể để khối trống.');
      for(const entry of ast.statements){
        const expected=sectionOf(entry);
        if(expected!==entry.section)error('E01',entry,expected?
          'Lệnh '+entry.kind+' phải nằm trong khối '+expected+'.':
          'Đặt '+entry.kind+' trực tiếp trong diagram, ngoài ba khối.');
      }
    }
    validate(ast, model, error);
    diagnostics.sort((a,b) => a.line-b.line || a.column-b.column);
    return {ast,diagnostics,model};
  }

  // Coordinates and display choices do not participate in reference resolution.
  function validate(ast, model, report) {
    const nodes = new Map();
    const parents = new Map();
    const configs = new Map();
    const statuses = new Map();
    const candidates = [];
    for (const entry of ast.statements) {
      const {record, kind} = entry;
      if (record==='node') {
        if (nodes.has(entry.id)) {
          report('E02', entry.idToken, 'ID đã được khai báo: '+entry.id+'.', [entry.id]);
          continue;
        }
        const {idToken, parentToken, record, ...node} = entry;
        if (parentToken) parents.set(node.id,parentToken);
        node.options={...node.options};
        if (node.options.portrait!==undefined && !validPortrait(node.options.portrait)) {
          report('W02', entry, 'Ảnh phải là PNG, JPEG hoặc WebP hợp lệ được nhúng trực tiếp.', [node.id],
            'Chọn lại ảnh PNG, JPEG hoặc WebP. Bản vẽ vẫn giữ ô tên.');
          delete node.options.portrait;
        }
        nodes.set(node.id,node);
      } else if (record==='status') {
        const records=statuses.get(entry.id) ?? [];
        records.push(entry);
        statuses.set(entry.id,records);
      } else if (record==='config') {
        if (configs.has(kind)) {
          report('E03',entry,'Chỉ khai báo '+kind+' một lần.');
          continue;
        }
        configs.set(kind,entry);
        model.options[kind]=entry.value;
      } else candidates.push(entry);
    }
    function lookup(id, location, predicate) {
      const node=nodes.get(id);
      if (!node) report('E02',location,'Chưa khai báo ID '+id+'.',[id]);
      else if (!predicate(node)) report('E02',location,'Loại thực thể không hợp lệ tại ID '+id+'.',[id]);
      else return node;
      return null;
    }
    const frameLinks=[];
    for (const node of nodes.values()) {
      if (node.kind!=='branch') continue;
      if (lookup(node.parent,parents.get(node.id),isFrame)) {
        frameLinks.push({from:[node.id],to:[node.parent],line:node.line,column:node.column});
      }
    }
    for (const [id, records] of statuses) {
      const first=records[0];
      const node=lookup(id,first.idToken,isPerson);
      if (!node) continue;
      node.status=first.value;
      node.statusLine=first.line;
      for (const status of records.slice(1)) {
        const same=status.value===first.value;
        report(same?'W01':'E07',status,same?'Lặp trạng thái sinh tử.':'Trạng thái sinh tử mâu thuẫn cùng mốc.',[id]);
      }
      node.lines=[...node.lines,...records.map(status=>status.line)].sort(lineOrder);
    }
    model.nodes=[...nodes.values()];

    const distinct = new Map();
    const variants = new Map();
    for (const entry of candidates) {
      const {kind, from, to, options} = entry;
      const ids=[...from,...to];
      if (new Set(ids).size!==ids.length) {
        const code=kind==='birth'?'E05':'E04';
        report(code,entry,'Trùng ID trong cùng liên kết hoặc liên kết tự nối.',ids);
        continue;
      }
      const ends=entry.refs.map(ref=>lookup(ref.value,ref,()=>true));
      if (ends.some(node=>!node)) continue;
      if (!validEndpoints(entry, ends, report)) continue;
      const baseKey=edgeKey(entry);
      const orderedOptions=Object.entries(options).sort(([a],[b])=>a<b?-1:a>b?1:0);
      const semanticKey=JSON.stringify([baseKey,orderedOptions]);
      const original=distinct.get(semanticKey);
      const {record, refs, ...fields}=entry;
      const edge={...fields,id:baseKey, options:{...options},lines:[...fields.lines]};
      if (original) {
        original.lines.push(entry.line);
        report('W01',entry,'Lặp quan hệ '+kind+'.',ids);
        continue;
      }
      const alternatives=variants.get(baseKey) ?? [];
      if (alternatives.some(previous=>opposingStates(previous.edge,edge))) {
        report('E07',entry,'Các thuộc tính cùng mốc mâu thuẫn trên quan hệ '+kind+'.',ids);
      }
      distinct.set(semanticKey,edge);
      alternatives.push({edge,semanticKey});
      variants.set(baseKey,alternatives);
    }
    for (const alternatives of variants.values()) {
      if (alternatives.length<2) continue;
      // Canonical order gives each variant a unique ID regardless of source order.
      alternatives.sort((a,b)=>a.semanticKey<b.semanticKey?-1:1);
      alternatives.forEach(({edge},index)=>{ edge.id+='.'+(index+1); });
    }
    const facts=[...distinct.values()];
    const edges=combineRelationshipAttributes(facts, variants);
    const seniority=edges.filter(e=>e.kind==='sibling'&&e.options.older).map(e=>({
      ...e, from:[e.options.older], to:[...e.from,...e.to].filter(id=>id!==e.options.older)
    }));
    checkCycles(seniority,report,'Thứ tự anh chị em tạo thành chu trình.');
    checkCycles(frameLinks, report, 'Khung tổ chức tạo thành chu trình.');
    checkCycles(edges.filter(edge=>['biological','outside','bridge'].includes(edge.kind)), report,
      'Dữ kiện tổ tiên chắc chắn tạo thành chu trình.');
    resolveFamily(edges, report);
    checkOppositeCrush(edges, report);
    model.facts=facts.map(edge=>({...edge,options:{...edge.options},lines:[...edge.lines]}));
    model.edges=combineReversible(combineRoles(edges,report));
  }

  function validEndpoints(edge, nodes, report) {
    const {kind,options,from,to} = edge;
    const ids=[...from,...to];
    const invalid = (message, index=0) => {
      report('E02',edge.refs[index] ?? edge,message,ids);
      return false;
    };
    if (kind==='sibling') {
      if (options.older!==undefined) {
        const i=ids.indexOf(options.older);
        if (i<0) return invalid('older phải là ID của một trong hai anh chị em.');
        if (nodes[i].options.age<nodes[1-i].options.age)
          return invalid('Thứ tự anh chị em mâu thuẫn với tuổi đã khai báo.');
      }
      if (nodes.some(n=>n.kind==='gap')) {
        return nodes.filter(isPerson).length===1 && options.kind==='unknown'
          || invalid('Ô gạch chéo chỉ giữ vị trí anh chị em chưa rõ loại. Dùng unknown khi đã biết người cụ thể.');
      }
    }
    if (kind==='bridge') {
      const gapCount=nodes.filter(node=>node.kind==='gap').length;
      return gapCount>=1 && nodes.every(node=>node.kind==='gap'||isPerson(node))
        || invalid('Quan hệ bridge cần nối qua ô trung gian gap và giữ hướng xuống thế hệ sau.');
    }
    if (kind==='role') {
      for (const role of options.roles) {
        const unrestricted=['control','protect','supervise'].includes(role);
        if (!isPerson(nodes[0]) && !(unrestricted && isFrame(nodes[0])))
          return invalid('Nguồn không phù hợp với vai trò '+role+'.');
        const valid=unrestricted ? isPerson(nodes[1])||isFrame(nodes[1])
          : ['superior','master'].includes(role) ? isPerson(nodes[1]) : isFrame(nodes[1]);
        if (!valid) return invalid('Đích không phù hợp với vai trò '+role+'.',1);
      }
      return true;
    }
    if (['ally','enemy','hostile','rival','benefactor','collaboration'].includes(kind) && nodes.every(n=>isPerson(n)||isFrame(n))) return true;
    const bad=nodes.findIndex(node=>!isPerson(node));
    return bad===-1 || invalid('Quan hệ '+kind+' cần nối các nhân vật.',bad);
  }

  function edgeKey({kind,from,to}) {
    if (rules[kind].form==='pair') return kind+'.'+pairKey([...from,...to]);
    if (kind==='birth') return 'birth.'+pairKey(from);
    return kind+'.'+pairKey(from)+'.'+pairKey(to);
  }

  function opposingStates(a,b) {
    if(a.kind==='role'&&!a.options.roles.some(role=>b.options.roles.includes(role)))return false;
    if((a.options.state==='ended')!==(b.options.state==='ended'))return true;
    return ['state','heir','kind','older','affection','origin','visibility'].some(key =>
      a.options[key]!==undefined && b.options[key]!==undefined && a.options[key]!==b.options[key]);
  }

  function combineRelationshipAttributes(facts, variants) {
    const replacements = new Map();
    const absorbed = new Set();
    for (const [id, alternatives] of variants) {
      if (alternatives.length < 2) continue;
      const edges = alternatives.map(({edge}) => edge);
      const [first] = edges;
      if (first.module !== 'M1' && first.kind !== 'teach') continue;
      if (edges.some((edge, index) => edges.slice(0, index).some(other => opposingStates(edge, other)))) continue;
      const earliest = edges.reduce((a, b) => a.line <= b.line ? a : b);
      const options = Object.assign({}, ...edges.map(edge => edge.options));
      const lines = edges.flatMap(edge => edge.lines).sort(lineOrder);
      replacements.set(earliest.id, {...earliest, id, options, lines});
      for (const edge of edges) if (edge !== earliest) absorbed.add(edge.id);
    }
    return facts.filter(edge => !absorbed.has(edge.id)).map(edge => replacements.get(edge.id) ?? edge);
  }

  function combineRoles(edges, report) {
    const grouped=new Map();
    const result=[];
    for (const edge of edges) {
      if (edge.kind!=='role') {
        result.push(edge);
        continue;
      }
      const key=edgeKey(edge);
      let entry=grouped.get(key);
      if (!entry) {
        entry={...edge,options:{roles:[]},lines:[],id:key};
        grouped.set(key,entry);
        result.push(entry);
      }
      if (entry.options.roles.some(role=>edge.options.roles.includes(role))) {
        report('W01',edge,'Có vai trò đã được khai báo cho cùng nguồn và đích.',[...edge.from,...edge.to]);
      }
      const ended=new Set(entry.options.endedRoles||[]);
      if(edge.options.state==='ended')for(const role of edge.options.roles)ended.add(role);
      if(ended.size)entry.options.endedRoles=roleOrder.filter(role=>ended.has(role));
      const roles=new Set([...entry.options.roles,...edge.options.roles]);
      if(ended.size===roles.size)entry.options.state='ended';
      else if(ended.size)delete entry.options.state;
      else if(edge.options.state)entry.options.state=edge.options.state;
      entry.options.roles=roleOrder.filter(role=>roles.has(role));
      entry.lines=[...entry.lines,...edge.lines].sort(lineOrder);
      if (roles.has('member')&&roles.has('former_member')) {
        report('E07',edge,'Không thể vừa là thành viên vừa là cựu thành viên tại cùng mốc.',[...edge.from,...edge.to]);
      }
    }
    return result;
  }

  function combineReversible(edges) {
    const keyOf = (single, group) => single[0]+'.'+pairKey(group);
    const groups=new Map();
    for (const edge of edges) {
      if (!['split','merge','reversible'].includes(edge.kind)) continue;
      const key=edge.kind==='merge'?keyOf(edge.to,edge.from):keyOf(edge.from,edge.to);
      if (!groups.has(key)) groups.set(key,{key,edges:[]});
      const group=groups.get(key);
      group[edge.kind]=edge;
      group.edges.push(edge);
    }
    const replacements=new Map();
    for (const {key,edges:members,split,merge,reversible} of groups.values()) {
      if (!(reversible || split && merge)) continue;
      const {from,to}=reversible??split;
      if (members.length===1 || members.some(m=> (m.options.state==='ended') !== (members[0].options.state==='ended'))) continue;
      const first=members[0];
      const merged={...first, id:'reversible.'+key, kind:'reversible',from,to,lines:members.flatMap(e=>e.lines).sort(lineOrder)};
      for (const member of members) replacements.set(member.id,member===first?merged:null);
    }
    return edges.flatMap(edge=>replacements.has(edge.id)?replacements.get(edge.id)??[]:edge);
  }

  function checkCycles(edges, report, message) {
    const outgoing=new Map();
    for (const edge of edges) for (const source of edge.from) {
      const next=outgoing.get(source) ?? [];
      for (const target of edge.to) next.push({target,edge});
      outgoing.set(source,next);
    }
    const state=new Map();
    for (const start of outgoing.keys()) {
      if (state.has(start)) continue;
      const stack=[{id:start,index:0}];
      state.set(start,1);
      while (stack.length) {
        const current=stack.at(-1);
        const relation=outgoing.get(current.id)?.[current.index++];
        if (!relation) {
          state.set(current.id,2);
          stack.pop();
        } else if (state.get(relation.target)===1) {
          const loop=stack.slice(stack.findIndex(frame=>frame.id===relation.target)).map(frame=>frame.id);
          report('E04',relation.edge,message,[...loop,relation.target]);
        } else if (!state.has(relation.target)) {
          stack.push({id:relation.target,index:0});
          state.set(relation.target,1);
        }
      }
    }
  }

  function resolveFamily(edges, report) {
    const anchors=new Map();
    const directionalAffection=new Set();
    const confirmed=new Set();
    const byChild=new Map();
    for (const edge of edges) {
      if (edge.kind==='crush') directionalAffection.add(pairKey([...edge.from,...edge.to]));
      if (isUnion(edge.kind)) {
        const key=pairKey([...edge.from,...edge.to]);
        if (!anchors.has(key)) anchors.set(key,[]);
        anchors.get(key).push(edge);
      }
      if (!isChild(edge.kind)) continue;
      const child=edge.to[0];
      if (!byChild.has(child)) byChild.set(child,[]);
      byChild.get(child).push(edge);
      if (edge.from.length===2 && (isCertain(edge.kind)||edge.kind==='adoptive')) confirmed.add(pairKey(edge.from));
    }
    for (const edge of edges) {
      const {kind,from,to,options}=edge;
      const ids=[...from,...to];
      if (kind==='coparent' && !confirmed.has(pairKey(ids))) {
        report('E06',edge,'Chưa xác nhận hai người có con chung để dùng coparent.',ids);
      }
      if (!isChild(kind)) continue;
      if (kind==='outside' && (from.length!==2 || !options.evidence?.trim())) {
        report('E06',edge,'outside cần cặp cha mẹ và evidence nêu căn cứ, hôn nhân đối chiếu và ngày sinh.',ids);
      }
      if (from.length!==2) {
        if (options.via!==undefined) report('E06',edge,'via chỉ dùng với đúng cặp phụ huynh.',ids);
        continue;
      }
      const key=pairKey(from);
      const matching=anchors.get(key) ?? [];
      const choices=options.via ? matching.filter(anchor=>anchor.kind===options.via) : matching;
      if (choices.length>1 || options.via && choices.length!==1) {
        report('E06',edge,'Không xác định được một điểm neo của đúng cặp.',ids);
      } else if (!choices.length && directionalAffection.has(key)) {
        report('E06',edge,'Quan hệ crush một chiều không làm điểm neo cho nhánh con của cặp.',ids,
          'Khai báo liên kết đối xứng đã xác nhận cho cặp. Chỉ dùng coparent khi đã xác nhận hai người có con chung.');
      } else {
        edge.anchor=choices[0]?.id ?? null;
        edge.anchorKind=choices[0]?.kind ?? (kind==='uncertain'?'neutral':'coparent');
      }
    }
    const born=new Set();
    for (const edge of edges.filter(item=>item.kind==='birth')) {
      const children=edge.from;
      const groups=children.map(child=>{
        const branch=new Map();
        for (const item of byChild.get(child)??[]) {
          if (!isCertain(item.kind)) continue;
          const key=JSON.stringify([pairKey(item.from),item.anchor??null,item.anchorKind??null,item.kind]);
          if (!branch.has(key)) branch.set(key,[]);
          branch.get(key).push(item);
        }
        return branch;
      });
      const shared=[...groups[0].keys()].filter(key=>groups.every(group=>group.has(key)));
      const width=Math.max(...shared.map(key=>groups[0].get(key)[0].from.length));
      const exact=shared.filter(key=>groups[0].get(key)[0].from.length===width);
      const unique=exact.length===1&&groups.every(group=>group.get(exact[0]).length===1);
      if (children.length<2||children.length>3||children.some(child=>born.has(child))||!unique) {
        report('E05',edge,'Các trẻ trong birth phải cùng nhánh sinh học và chỉ thuộc một lần sinh.',children);
      } else {
        edge.childEdges=groups.map(group=>group.get(exact[0])[0].id);
        children.forEach(child=>born.add(child));
      }
    }
  }

  function checkOppositeCrush(edges, report) {
    const seen=new Set();
    for (const edge of edges) {
      if (edge.kind!=='crush'||edge.options.state==='ended') continue;
      const [a]=edge.from,[b]=edge.to;
      if (seen.has(b+'.'+a)) {
        report('W02',edge,'Hai dòng crush ngược chiều. Cần xác nhận tình cảm ở cả hai phía trước khi dùng mutual_crush.',[a,b]);
      }
      seen.add(a+'.'+b);
    }
  }

  function validPortrait(value) {
    const match=/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
    if (!match) return false;
    try {
      const bytes=atob(match[2]);
      switch (match[1]) {
        case 'png': return bytes.length>=33 && bytes.startsWith('\x89PNG\r\n\x1A\n') && bytes.slice(12,16)==='IHDR';
        case 'jpeg': return bytes.length>=4 && bytes.startsWith('\xff\xd8\xff') && bytes.endsWith('\xff\xd9');
        case 'webp': return bytes.length>=20 && bytes.startsWith('RIFF') && bytes.slice(8,15)==='WEBPVP8';
      }
    } catch { return false; }
  }

  // Derive two-generation paths for inspection only. Never add an extra edge.
  function generationPaths(model) {
    const nodes = new Map((model.nodes || []).map(n => [n.id, n]));
    const incoming = new Map(), outgoing = new Map();
    function index(map, id, edge) {
      if (!map.has(id)) map.set(id, []);
      map.get(id).push(edge);
    }
    for (const edge of model.edges || []) {
      if (edge.kind !== 'biological') continue;
      index(incoming,edge.to[0],edge);
      for (const id of edge.from) index(outgoing,id,edge);
    }
    const paths = [];
    for (const [via, first] of incoming) {
      for (const upper of first) for (const lower of outgoing.get(via) || []) {
        for (const from of upper.from) {
          const to = lower.to[0];
          if (!nodes.get(from)?.name || !nodes.get(to)?.name) continue;
          paths.push({from, via, to, edges:[upper.id,lower.id]});
        }
      }
    }
    return paths;
  }
  CRD.generationPaths = generationPaths;

  CRD.language=language;
  CRD.relationRules=rules;
  CRD.roleOrder=roleOrder;
  if (typeof module==='object' && module.exports) module.exports={language,rules,roleOrder};
})(globalThis);
