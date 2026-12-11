// Worked example: the meta-agent's consistency audit. Checks that every agent file has name/description/model/skills,
// every listed skill exists, every skill is used and owned once (roster §2), skills: lists equal roster §3,
// every agent has knowledge/<agent>/docs and /examples, and the "Before you answer" section is present.
// Run: node knowledge/meta-agent/examples/audit-team.mjs
import fs from 'node:fs'; import path from 'node:path'; import url from 'node:url';
const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '../../..'); const r = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const problems = []; const fm = t => { const m = t.match(/^---\n([\s\S]*?)\n---/); return m ? m[1] : ''; };
const roster = r('docs/expert-roster.md'); const sec3 = roster.split('## 3.')[1].split('## 4.')[0];
const want = Object.fromEntries([...sec3.matchAll(/^\| ([a-z-]+)(?: \(\w+\))? \| ([a-z, -]+) \|$/gm)].map(m => [m[1], m[2].split(', ')]));
const skills = fs.readdirSync(path.join(ROOT, '.claude/skills')); const used = new Set();
const agents = fs.readdirSync(path.join(ROOT, '.claude/agents')).filter(f => f.endsWith('.md'));
for (const f of agents) {
  const name = f.slice(0, -3), t = r('.claude/agents/' + f), head = fm(t);
  for (const k of ['name', 'description', 'tools', 'model']) if (!new RegExp(`^${k}: `, 'm').test(head)) problems.push(`${name}: missing ${k}`);
  const list = [...head.matchAll(/^  - ([a-z-]+)$/gm)].map(m => m[1]); list.forEach(s => used.add(s));
  if (JSON.stringify(list) !== JSON.stringify(want[name])) problems.push(`${name}: skills differ from roster §3`);
  list.filter(s => !skills.includes(s)).forEach(s => problems.push(`${name}: skill ${s} has no SKILL.md`));
  for (const d of ['docs', 'examples']) { const p = path.join(ROOT, 'knowledge', name, d);
    if (!fs.existsSync(p) || fs.readdirSync(p).length === 0) problems.push(`${name}: knowledge/${name}/${d}/ missing or empty`); }
  if (!/^## Before you answer$/m.test(t)) problems.push(`${name}: no "Before you answer" section`);
}
skills.filter(s => !used.has(s)).forEach(s => problems.push(`skill ${s} is used by no agent`));
for (const s of skills) { const t = r(`.claude/skills/${s}/SKILL.md`); if (!new RegExp(`^name: ${s}$`, 'm').test(fm(t))) problems.push(`skill ${s}: name differs from folder`); }
console.log(`${agents.length} agents, ${skills.length} skills checked`);
problems.forEach(p => console.log('PROBLEM', p)); console.log(problems.length ? 'FAIL' : 'PASS'); process.exit(problems.length ? 1 : 0);
