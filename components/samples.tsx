import type { Case } from "@/lib/contracts";

export function Samples({ samples }: { samples: Case[] }) {
  return samples.map((sample, index) => (
    <div className="sample" key={sample.order}>
      <div>
        <b>입력 {index + 1}</b>
        <pre>{sample.input}</pre>
      </div>
      <div>
        <b>출력 {index + 1}</b>
        <pre>{sample.expectedOutput}</pre>
      </div>
    </div>
  ));
}
