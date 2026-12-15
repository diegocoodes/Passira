export function csvCell(value: unknown) {
  let text = String(value ?? '');
  if (/^[\s\uFEFF]*[=+@-]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}
export const writeCsv = (rows: unknown[][]) => '\uFEFF' + rows.map(row => row.map(csvCell).join(';')).join('\r\n');

export function parseCsv(input: string, maxRows = 501): string[][] {
  if (input.length > 80000) throw new Error('O CSV excede o limite de 80 mil caracteres.');
  const text = input.replace(/^\uFEFF/, '');
  const delimiter = text.split(/\r?\n/, 1)[0]?.includes(';') ? ';' : ',';
  const rows: string[][] = []; let row: string[] = [], cell = '', quoted = false, closed = false;
  const pushRow = () => { row.push(cell); if (row.some(value => value.trim())) rows.push(row); row = []; cell = ''; closed = false; if (rows.length > maxRows) throw new Error('Importe até 500 bairros por arquivo.'); };
  for (let i = 0; i < text.length; i++) {
    const character = text[i];
    if (quoted) {
      if (character === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else { quoted = false; closed = true; } }
      else cell += character;
    } else if (character === delimiter) { row.push(cell); cell = ''; closed = false; }
    else if (character === '\n' || character === '\r') { if (character === '\r' && text[i + 1] === '\n') i++; pushRow(); }
    else if (character === '"' && !cell && !closed) quoted = true;
    else { if (closed || character === '"') throw new Error(`CSV inválido próximo à linha ${rows.length + 1}.`); cell += character; }
  }
  if (quoted) throw new Error('Há uma célula com aspas abertas no CSV.');
  if (cell || row.length) pushRow();
  return rows;
}
