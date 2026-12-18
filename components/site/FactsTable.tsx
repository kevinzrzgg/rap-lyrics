type FactsTable = { caption?: string; columns: string[]; rows: { cells: string[] }[] };

/** A facts table from the content: first column reads as row labels, every other cell carries its column's name for the phone restack. Shared by the pages that render a content `table`. */
export default function FactsTable({ table }: { table: FactsTable }) {
  return (
    <div className="table-wrap">
      <table>
        {table.caption ? <caption>{table.caption}</caption> : null}
        <thead>
          <tr>{table.columns.map((c, i) => <th key={i} scope="col">{c}</th>)}</tr>
        </thead>
        <tbody>
          {table.rows.map((r, i) => (
            <tr key={i}>
              {r.cells.map((c, j) =>
                j === 0 ? <th key={j} scope="row">{c}</th> : <td key={j} data-label={table.columns[j] ?? ""}>{c}</td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
