import { Download } from "lucide-react";
import { version } from "../package.json";
import license from "../LICENSE?raw";
import notices from "../THIRD-PARTY.txt?raw";
import sample from "../samples/tasks.csv?raw";

function downloadSample() {
  const url = URL.createObjectURL(
    new Blob([sample], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "Aspira-sample.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function About() {
  return (
    <section className="card memory about">
      <h2>Aspira v{version}</h2>
      <p>
        Try the importer with five fictional rows. Downloading the file leaves
        your workspace unchanged.
      </p>
      <button className="selected" onClick={downloadSample}>
        <Download aria-hidden />
        Download sample CSV
      </button>
      <p>
        In an empty workspace, open More → Modules and select CSV. Look for four
        new tasks, one duplicate and two overlapping times. Cancel the preview
        to leave everything as it was.
      </p>
      <details>
        <summary>MIT License and third-party notices</summary>
        <pre tabIndex={0} role="region" aria-label="Aspira license">
          {license}
        </pre>
        <h3>Third-party software</h3>
        <pre tabIndex={0} role="region" aria-label="Dependency licenses">
          {notices}
        </pre>
      </details>
    </section>
  );
}
