import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  ACTIVITY_STAGES,
  DEFAULT_HELPERS_CODE,
  LESSONS,
  TIERS,
  TOPICS,
} from '../curriculum/lessons.js';
import { ACTION_BASE_DURATIONS } from '../game/constants.js';
import { FarmEngine } from '../game/farmEngine.js';
import { checkChatAnswer, checkChatCode } from '../curriculum/simpleTopics.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BOOTSTRAP_PATH = path.resolve(__dirname, '../python/pythonBootstrap.py');

test('Curriculum structure: 3 tiers, 16 topics, 10 mastery activities each (160 total)', () => {
  assert.equal(TIERS.length, 3);
  assert.equal(TOPICS.length, 16);
  assert.equal(LESSONS.length, 160);

  const seenIds = new Set();
  for (let ti = 0; ti < TOPICS.length; ti++) {
    const topic = TOPICS[ti];
    assert.equal(topic.number, ti + 1);
    assert.ok(topic.title && topic.topic && topic.summary && topic.guideHtml && topic.conceptBadge);
    assert.equal(topic.activities.length, 10);
    for (let ai = 0; ai < 10; ai++) {
      const act = topic.activities[ai];
      assert.ok(!seenIds.has(act.id), `Duplicate activity id: ${act.id}`);
      seenIds.add(act.id);
      assert.equal(act.stage, ACTIVITY_STAGES[ai]);
      assert.equal(act.codeLabel, `${ti + 1}.${ai + 1}`);
      assert.ok(act.title && act.prompt && act.starterCode && act.solutionCode);
      assert.ok(Array.isArray(act.commands) && (act.practiceMode === 'independent' || act.commands.length >= 1), `Missing commands on ${act.codeLabel}`);
      assert.ok(typeof act.victoryText === 'string' && act.victoryText.length > 0, `Missing victoryText on ${act.codeLabel}`);
      assert.ok(Array.isArray(act.objectives) && act.objectives.length >= 1);
      assert.ok(Array.isArray(act.hints) && act.hints.length >= 1);
      assert.equal(act.practiceMode, ai < 3 ? 'tutorial' : ai < 5 ? 'guided' : 'independent');
      assert.equal(act.suggestedCodes.length > 0, ai < 3);
      assert.equal(act.guidedLines.length > 0, ai >= 3 && ai < 5);
      if (ai >= 5) assert.equal(act.commands.length, 0);
      assert.ok(act.rewards && typeof act.rewards === 'object');
      if (ti === 0) {
        assert.ok(!/\b(move|say|do_a_flip)\s*\(/.test(act.starterCode), `Topic 1 starter ${act.codeLabel} must be pure print()`);
        assert.ok(!/\b(move|say|do_a_flip)\s*\(/.test(act.solutionCode), `Topic 1 solution ${act.codeLabel} must be pure print()`);
      }
    }
  }
});

test('concatenation chat joins a free answer into a full sentence', () => {
  const activity = TOPICS[2].activities[0];
  assert.equal(activity.topicNumber, 3);
  assert.equal(activity.practiceMode, 'tutorial');
  assert.ok(activity.suggestedCodes.some((code) => code.includes(' + book + ')));
  const code = 'book = "A very different book"\nprint("I would bring " + book + ".")';
  const ctx = { code, stdoutLines: ['I would bring A very different book.'], userMeta: { primitives: { book: 'A very different book' } } };
  assert.equal(checkChatCode(activity, code), '');
  assert.equal(checkChatAnswer(activity, ctx).done, true);
  assert.equal(checkChatAnswer(activity, { ...ctx, code: 'book = "A very different book"\nprint(book)' }).done, false);
});

test('print stages ask a visible Merchant question and leave the reply for students', () => {
  for (const activity of TOPICS[0].activities) {
    assert.ok(activity.merchantMessage);
    if (activity.practiceMode === 'tutorial') assert.match(activity.starterCode, /print\(""\)/);
    assert.doesNotMatch(activity.starterCode, /print\("(?:Hello|My name|I am|My favorite|Thank you)/);
  }
});

test('the two chat topics ask different questions and reply in the Merchant’s voice', () => {
  const first = TOPICS[0].activities.map((activity) => activity.merchantMessage);
  const second = TOPICS[1].activities.map((activity) => activity.merchantMessage);
  assert.equal(new Set([...first, ...second]).size, 20);
  for (const message of [...first, ...second]) {
    assert.doesNotMatch(message, /\b(?:choose|print|variable|code|any .* is okay)\b/i);
  }
  const breakfast = TOPICS[1].activities[0];
  const reply = checkChatAnswer(breakfast, {
    code: 'breakfast = "Noodles"\nprint(breakfast)',
    stdoutLines: ['Noodles'],
    userMeta: { primitives: { breakfast: 'Noodles' } },
  });
  assert.equal(reply.done, true);
  assert.match(reply.feedback, /Noodles/);
});

test('chat keeps students on topic, teaches required choices, and accepts personal answers', () => {
  const greeting = TOPICS[0].activities[0];
  assert.equal(checkChatAnswer(greeting, { code: 'print("Potato")', stdoutLines: ['Potato'], userMeta: {} }).done, false);
  assert.match(checkChatAnswer(greeting, { code: 'print("Potato")', stdoutLines: ['Potato'], userMeta: {} }).feedback, /Type Hello!, Hi!, Good morning! inside the double quotes.*print\("Hi!"\)/s);
  assert.equal(checkChatAnswer(greeting, { code: 'print("Hi!")', stdoutLines: ['Hi!'], userMeta: {} }).done, true);
  assert.match(checkChatCode(greeting, 'move(East)\nprint("Hi!")'), /Stay with this activity/);
  assert.equal(checkChatCode(greeting, 'print("Hi!")'), '');

  const printActivity = TOPICS[0].activities[3];
  assert.equal(checkChatAnswer(printActivity, { code: 'print("Potato")', stdoutLines: ['Potato'], userMeta: {} }).done, true);
  assert.equal(checkChatAnswer(TOPICS[0].activities[1], { code: 'print("Lena")', stdoutLines: ['Lena'], userMeta: {} }).done, true);
  assert.equal(checkChatAnswer(TOPICS[0].activities[2], { code: 'print("12")', stdoutLines: ['12'], userMeta: {} }).done, true);

  const variableActivity = TOPICS[1].activities[0];
  assert.equal(checkChatAnswer(variableActivity, { code: 'breakfast = "Pancakes"\nprint(breakfast)', stdoutLines: ['Pancakes'], userMeta: { primitives: { breakfast: 'Pancakes' } } }).done, true);
  assert.equal(checkChatAnswer(variableActivity, { code: 'breakfast = "Noodles"\nprint(breakfast)', stdoutLines: ['Noodles'], userMeta: { primitives: { breakfast: 'Noodles' } } }).done, true);
  assert.match(checkChatCode(variableActivity, 'breakfast = "Noodles"\nmove(East)\nprint(breakfast)'), /Stay with this activity/);
  assert.equal(checkChatAnswer(variableActivity, { code: 'breakfast = "Pancakes"\nprint("Pancakes")', stdoutLines: ['Pancakes'], userMeta: { primitives: { breakfast: 'Pancakes' } } }).done, false);
  assert.equal(checkChatAnswer(variableActivity, { code: 'breakfast = "Pancakes"\nprint(breakfast)', stdoutLines: ['Eggs'], userMeta: { primitives: { breakfast: 'Pancakes' } } }).done, false);
});

test('the open question accepts varied questions but rejects a stray word', () => {
  const activity = TOPICS[0].activities[8];
  const answer = (line) => checkChatAnswer(activity, {
    code: `print(${JSON.stringify(line)})`, stdoutLines: [line], userMeta: {},
  });
  assert.equal(answer('Banana').done, false);
  assert.match(answer('Banana').feedback, /question ending in \?/);
  assert.equal(answer('Could you show me the river?').done, true);
  assert.equal(answer('What does the market sell?').done, true);
  assert.equal(answer('Banana?').done, false);
});

test('All 160 starterCode and solutionCode scripts compile cleanly in Python 3', () => {
  const payload = LESSONS.map((l) => ({
    id: l.id,
    label: l.codeLabel,
    starterCode: l.starterCode,
    solutionCode: l.solutionCode,
  }));

  const checker = `
import json, sys
items = json.loads(sys.stdin.read())
errors = []
for item in items:
    for key in ("starterCode", "solutionCode"):
        try:
            compile(item[key], f"{item['id']}_{key}.py", "exec")
        except SyntaxError as exc:
            errors.append(f"{item['label']} ({key}): {exc}")
print(json.dumps({"errors": errors}))
`;
  const proc = spawnSync('python3', ['-c', checker], {
    input: JSON.stringify(payload),
    encoding: 'utf8',
  });
  assert.equal(proc.status, 0, proc.stderr || 'python3 compile check failed');
  const out = JSON.parse(proc.stdout);
  assert.deepEqual(out.errors, [], `Syntax errors found:\n${out.errors.join('\n')}`);
});

test('All 160 solutionCode scripts execute via pythonBootstrap.py and pass 100% of objectives', () => {
  const bootstrapSrc = fs.readFileSync(BOOTSTRAP_PATH, 'utf8');
  return runAllSolutionsWithLiveBridge(bootstrapSrc);
});

import { spawn } from 'node:child_process';

async function runAllSolutionsWithLiveBridge(bootstrapSrc) {
  const bridgePy = `
import json, os, sys, tempfile
bootstrap_path = sys.argv[1]
real_stdout = sys.stdout
real_stdin = sys.stdin

def send(obj):
    real_stdout.write(json.dumps(obj) + "\\n")
    real_stdout.flush()

def recv():
    line = real_stdin.readline()
    if not line:
        raise EOFError("Bridge closed")
    return json.loads(line)

with open(bootstrap_path, "r", encoding="utf-8") as f:
    boot_src = f.read()

with tempfile.TemporaryDirectory() as tmp:
    os.chdir(tmp)
    ns = {"__name__": "__pyfarm_boot__"}
    def _pyfarm_call(fn, args_json, fname, lineno):
        send({"type": "call", "fn": fn, "args": json.loads(args_json)})
        resp = recv()
        return json.dumps(resp)
    def _pyfarm_emit_io(stream, text):
        send({"type": "io", "stream": stream, "text": text})
    def _pyfarm_should_stop():
        return False
    ns["_pyfarm_call"] = _pyfarm_call
    ns["_pyfarm_emit_io"] = _pyfarm_emit_io
    ns["_pyfarm_should_stop"] = _pyfarm_should_stop
    exec(compile(boot_src, "pythonBootstrap.py", "exec"), ns)

    while True:
        cmd = recv()
        if cmd.get("type") == "exit":
            break
        files = cmd["files"]
        raw = ns["run_user_code"](json.dumps(files), "main.py", True)
        send({"type": "done", "result": json.loads(raw)})
`;

  const child = spawn('python3', ['-u', '-c', bridgePy, BOOTSTRAP_PATH], {
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  let stderrBuf = '';
  child.stderr.on('data', (chunk) => {
    stderrBuf += chunk.toString();
  });

  const lineQueue = [];
  let lineWaiter = null;
  let lineReject = null;
  let stdoutBuf = '';
  child.stdout.on('data', (chunk) => {
    stdoutBuf += chunk.toString();
    let nl;
    while ((nl = stdoutBuf.indexOf('\n')) >= 0) {
      const line = stdoutBuf.slice(0, nl);
      stdoutBuf = stdoutBuf.slice(nl + 1);
      if (!line.trim()) continue;
      if (lineWaiter) {
        const w = lineWaiter;
        lineWaiter = null;
        lineReject = null;
        w(JSON.parse(line));
      } else {
        lineQueue.push(JSON.parse(line));
      }
    }
  });

  child.once('exit', (code) => {
    if (lineReject) {
      const r = lineReject;
      lineWaiter = null;
      lineReject = null;
      r(new Error(`Python bridge exited early (${code}): ${stderrBuf}`));
    }
  });

  const nextMsg = () =>
    lineQueue.length > 0
      ? Promise.resolve(lineQueue.shift())
      : new Promise((resolve, reject) => {
          lineWaiter = resolve;
          lineReject = reject;
        });

  const sendMsg = (obj) => {
    child.stdin.write(`${JSON.stringify(obj)}\n`);
  };

  const failures = [];

  try {
    for (const activity of LESSONS) {
      let seq = 0;
      const rolls = [0.1, 0.25, 0.5, 0.95, 0.99];
      const engine = new FarmEngine({ rng: () => rolls[seq++ % rolls.length] });
      engine.clear();
      if (typeof activity.setup === 'function') {
        activity.setup(engine);
      }
      engine.resetStats();

      const stdoutLines = [];
      let waitTicks = 0;

      sendMsg({
        type: 'run',
        files: {
          'main.py': activity.solutionCode,
          'helpers.py': DEFAULT_HELPERS_CODE,
        },
      });

      let runResult = null;
      while (true) {
        const msg = await nextMsg();
        if (msg.type === 'io') {
          if (msg.stream === 'stdout' && String(msg.text).trim().length > 0) {
            stdoutLines.push(String(msg.text));
          }
          continue;
        }
        if (msg.type === 'call') {
          const execRes = engine.executeAction(msg.fn, msg.args);
          const dur = ACTION_BASE_DURATIONS[msg.fn] ?? 0;
          if (dur > 0) {
            engine.tick(dur);
          } else if (msg.fn === 'can_harvest' && !execRes.result && waitTicks < 400) {
            waitTicks++;
            engine.tick(0.45);
          }
          sendMsg({ result: execRes.result });
          continue;
        }
        if (msg.type === 'done') {
          runResult = msg.result;
          break;
        }
      }

      if (!runResult.ok) {
        failures.push(`${activity.codeLabel} (${activity.id}) runtime error: ${runResult.error?.type}: ${runResult.error?.message}`);
        continue;
      }

      const ctx = {
        engine,
        code: activity.solutionCode,
        stdoutCount: stdoutLines.length,
        stdoutLines,
        userMeta: runResult.meta,
      };
      const missed = activity.objectives
        .map((o) => ({ label: o.label, res: o.check(ctx) }))
        .filter((x) => !x.res.done)
        .map((x) => `${x.label} (${x.res.current}/${x.res.target})`);

      if (missed.length > 0) {
        failures.push(`${activity.codeLabel} (${activity.id}) missed objectives: ${missed.join('; ')}`);
      }
    }
  } finally {
    sendMsg({ type: 'exit' });
    child.stdin.end();
    await new Promise((res) => child.once('exit', res));
  }

  assert.deepEqual(failures, [], `Failed curriculum solutions (${failures.length}/160):\n${failures.join('\n')}`);
}
