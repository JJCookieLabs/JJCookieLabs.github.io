// Synchronisation du texte CRSH. Les positions des changements sont celles du texte d'entrée.
const CrshCardSync = (() => {
  const id = "[A-ZÀ-ÖØ-Þ]{3}\\.[A-ZÀ-ÖØ-Þ?]";
  const header = new RegExp("^" + id + "$");
  const shortWht = new RegExp("^((?:M(?:\\?|\\d{1,2})\\s*:?\\s*)?(?:J\\d{1,2}\\s*:\\s*)?)(?:(" + id + ")\\s*)?(wht[XV]?)(?=\\s*(?:\\||\\{|$))");
  const inverse = new Map([["=>","<="],["<=","=>"],["!>","<!"],["<!","!>"]]);

  function relationKey(row) {
    let {from, to, sign} = row;
    if (row.customRelation) sign = "<=" + row.desc + "=>";
    if (sign === "<=" || sign === "<!") {
      [from, to] = [to, from];
      sign = inverse.get(sign);
    } else if (!inverse.has(sign) && from > to) {
      [from, to] = [to, from];
    }
    return JSON.stringify([row.date, from, sign, to, row.uncertain, row.struck]);
  }

  function splitEvents(value){
   const parts=[];
   let start=0,depth=0;
   for(let i=0;i<value.length;i++){
    if(value[i]==="{")depth++;
    else if(value[i]==="}")depth=Math.max(0,depth-1);
    else if(value[i]===";"&&!depth){parts.push(value.slice(start,i));start=i+1}
   }
   parts.push(value.slice(start));
   return parts;
  }

  function annotations(code, row) {
    const notes = new Map();
    for (const match of code.matchAll(/\[([^\]]*)\]/g)) {
      for (const fragment of splitEvents(match[1])) {
        const raw = fragment.trim();
        if (!raw) continue;
        const portable = raw.replace(shortWht, (_, prefix, who, verb) => {
          const actor = who || row.from;
          return prefix + actor + verb + (actor === row.to ? row.from : row.to);
        });
        const key = portable.replace(/^(M|J)0(?=\d)/, "$1").replace(/^(M(?:\d+|\?)\s+J)0(?=\d)/, "$1");
        if (!notes.has(key)) notes.set(key, {raw, portable});
      }
    }
    return notes;
  }

  function withNotes(line, code, events) {
    const bracket = events.length ? "[" + events.join("; ") + "]" : "";
    if (/\[[^\]]*\]/.test(code)) {
      let first = true;
      return code.replace(/\[[^\]]*\]/g, () => {
        if (!first) return "";
        first = false;
        return bracket;
      }) + line.slice(code.length);
    }
    return code.replace(/((?:\s*<\/x>)*\s*)$/, (_, end) => " " + bracket + end) + line.slice(code.length);
  }

  function sync(text, model, previous, codeLine) {
    const lines = text.split("\n"), starts = [], cards = new Map(), pending = new Set();
    const rowsByLine = new Set(model.relationLines.map(row => row.line));
    let offset = 0, owner = "", section, strikeDepth = 0;
    const validRows = [];
    const mentioned = new Set();
    for (const [i, line] of lines.entries()) {
      starts.push(offset);
      offset += line.length + 1;
      const code = codeLine(line).trim().replace(/^\uFEFF/, "");
      for (const tag of code.match(/<\/?x>/g) || []) {
        strikeDepth += tag === "<x>" ? 1 : -1;
        if (strikeDepth < 0) return {edits:[], snapshot:previous};
      }
      const unfinished = ["[]","{}"].some(([a,b]) => code.split(a).length !== code.split(b).length);
      if (unfinished) {
        pending.add(owner);
        rowsByLine.delete(i);
      } else if (header.test(code)) {
        if (section) section.end = i;
        section = {start:i, end:lines.length, others:null};
        owner = code;
        cards.set(owner, section);
      } else if (section && /^\/\/autres?\s*$/.test(line.trim())) {
        section.others = i;
      } else if (code && !rowsByLine.has(i) && !/^(?:#|(?:SX|ecl|cls)\s*!?=|\{|<\/?x>$)/.test(code) && !/^[\d?_./]+\s*:\s*\[/.test(code)) {
        pending.add(owner);
      }
    }
    if (strikeDepth) return {edits:[], snapshot:previous};
    for (const row of model.relationLines) if (rowsByLine.has(row.line)) {
      validRows.push(row);mentioned.add(row.from);mentioned.add(row.to);
    }
    if (!pending.size) for (const event of model.events) if (!event.relation && /^[\d?]{4}[/_]/.test(event.date)) {
      mentioned.add(event.from);mentioned.add(event.to);
    }
    const groups = new Map();
    for (const row of validRows) {
      const key = relationKey(row);
      if (!groups.has(key)) groups.set(key, []);
      const code = codeLine(lines[row.line]);
      groups.get(key).push({row, code, notes:annotations(code,row)});
    }

    const edits = [], additions = new Map(), snapshot = new Map();
    function replaceLine(i, value) {
      const old = lines[i];
      if (value === old) return;
      let left = 0, right = 0;
      while (left < old.length && left < value.length && old[left] === value[left]) left++;
      while (right < old.length-left && right < value.length-left &&
             old[old.length-1-right] === value[value.length-1-right]) right++;
      edits.push({at:starts[i]+left, length:old.length-left-right, value:value.slice(left,value.length-right)});
    }
    for (const [key, entries] of groups) {
      const first = entries[0].row;
      const persons = [...new Set([first.from, first.to])];
      const owners = new Set(entries.map(entry => entry.row.owner));
      const missing = persons.filter(person => !owners.has(person));
      const prior = previous.get(key);
      if (persons.some(person => pending.has(person))) {
        if (prior) snapshot.set(key, prior);
        continue;
      }
      if (prior && missing.some(person => cards.has(person)) && entries.every(e => persons.includes(e.row.owner))) {
        // Une ligne précédemment synchronisée vient d’être supprimée ou remplacée.
        for (const {row,code} of entries) {
          const tags = code.match(/<\/?x>/g) || [];
          const balance = tags.reduce((n,tag) => n + (tag === "<x>" ? 1 : -1), 0);
          const keep = (balance > 0 ? "<x>" : "</x>").repeat(Math.abs(balance));
          replaceLine(row.line, keep + lines[row.line].slice(code.length).trimStart());
        }
        continue;
      }
      const merged = new Map();
      for (const {notes} of entries) for (const [event, item] of notes) merged.set(event,item.portable);
      if (prior) for (const event of prior) {
        if (persons.some(person => owners.has(person) && !entries.some(e => e.row.owner === person && e.notes.has(event)))) merged.delete(event);
      }
      for (const {row,code,notes} of entries) {
        if (notes.size === merged.size && [...notes.keys()].every(k => merged.has(k))) continue;
        const list = [...merged].map(([event,portable]) => notes.get(event)?.raw || portable);
        replaceLine(row.line, withNotes(lines[row.line],code,list));
      }
      for (const person of missing) {
        const isLeft = person === first.from;
        const sign = isLeft ? first.sign : inverse.get(first.sign) || first.sign;
        let line = (first.uncertain ? "~~~" : "") + first.writtenDate + ": " + person + sign + (isLeft ? first.to : first.from);
        if (merged.size) line += " [" + [...merged.values()].join("; ") + "]";
        if (first.struck) line = "<x>" + line + "</x>";
        if (!additions.has(person)) additions.set(person,{main:[],custom:[]});
        additions.get(person)[first.customRelation ? "custom" : "main"].push(line);
      }
      snapshot.set(key, new Set(merged.keys()));
    }
    // Une ligne inachevée peut momentanément disparaître des deux côtés.
    if (pending.size) for (const [key,events] of previous) {
      if (!groups.has(key)) {
        const [,a,,b] = JSON.parse(key);
        if (pending.has(a) || pending.has(b)) snapshot.set(key,events);
      }
    }
    const before = new Map();
    function insert(i, content) {
      if (!content.length) return;
      if (!before.has(i)) before.set(i,[]);
      before.get(i).push(...content);
    }
    function boundary(end, start) {
      while (end > start && !lines[end-1].trim()) end--;
      return end;
    }
    for (const [person,part] of cards) {
      const add = additions.get(person);
      if (!add) continue;
      const end = boundary(part.end,part.start+1);
      insert(part.others ?? end,add.main);
      insert(end,add.custom);
    }
    const tail = [];
    for (const person of model.people) {
      if (cards.has(person.id) || !mentioned.has(person.id)) continue;
      const add = additions.get(person.id) || {main:[],custom:[]};
      tail.push("",person.id,"SX="+person.SX);
      for (const field of ["ecl","cls"]) for (const value of person[field]) {
        tail.push(field + (value.startsWith("≠ ") ? "!="+value.slice(2) : "="+value));
      }
      tail.push(...add.main,"//autres",...add.custom);
    }
    insert(lines.length,tail);
    const newline = text.includes("\r\n") ? "\r\n" : "\n";
    for (const [i,content] of before) {
      const pastEnd = i === lines.length;
      edits.push({at:pastEnd?text.length:starts[i],length:0,
        value:(pastEnd?newline:"") + content.join(newline) + (pastEnd?"":newline)});
    }
    edits.sort((a,b) => b.at-a.at || b.length-a.length);
    return {edits,snapshot};
  }

  function mapPosition(position, edits) {
    let mapped = position;
    for (const {at,length,value} of edits) {
      if(position <= at) continue;
      if(position >= at + length) mapped += value.length - length;
      else mapped += Math.min(position-at,value.length) - (position-at);
    }
    return mapped;
  }
  return {sync,mapPosition,splitEvents};
})();
