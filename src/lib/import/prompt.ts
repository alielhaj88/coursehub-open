/**
 * The prompt a user pastes into their own AI (Claude, ChatGPT, Gemini…) to get a CourseHub course.
 * The format described here is what parse.ts reads: change one, change the other, and run the tests
 * (prompt.test.ts parses EXAMPLE_COURSE and checks the spec against the parser's limits).
 */
import { LIMITS } from "./parse";

/** A small course in the exact format. It appears in the prompt and is parsed by the tests. */
export const EXAMPLE_COURSE = `=== COURSEHUB COURSE v1 ===
title: Intro to Python for Data Work
subtitle: Read, clean and summarise a small table of data with a few lines of Python.
code: IP
author: Written with an AI assistant
reward: A new notebook and a good coffee | Marks the first time I analysed data on my own.
pass: 70

=== SECTION: Variables and data types ===

=== LESSON ===
type: reading
title: What a variable is
lede: A variable is a name attached to a value, so you can use the value again without retyping it.
sources:
- The Python Tutorial, section 3: An Informal Introduction to Python | https://docs.python.org/3/tutorial/introduction.html
- Python documentation: Built-in Types | https://docs.python.org/3/library/stdtypes.html
links:
- [The official Python tutorial](https://docs.python.org/3/tutorial/) | docs
---
## Names and values

In Python you create a variable by assigning to it:

\`\`\`python
price = 4.5
quantity = 12
total = price * quantity
print(total)  # 54.0
\`\`\`

The name on the left is the **variable**. The value on the right is what it holds. Python works out the type itself: \`4.5\` is a \`float\`, \`12\` is an \`int\`.

| Type | Example | Used for |
| --- | --- | --- |
| int | \`12\` | counting |
| float | \`4.5\` | measuring |
| str | \`"cafe"\` | text |

**Key result.** Assigning with \`=\` never compares anything: it attaches a name to a value. To compare, use \`==\`.

For a formula such as the mean, $\\bar{x} = \\frac{1}{n}\\sum_{i=1}^{n} x_i$, the code is \`sum(xs) / len(xs)\`.

=== LESSON ===
type: check
title: Check: variables and types
---
### Question
What does \`total = price * quantity\` do when price is 4.5 and quantity is 12?
- [ ] It tests whether total equals 54.0
- [x] It stores 54.0 under the name total
- [ ] It prints 54.0 to the screen
- [ ] It raises an error because the types differ
Hint: Work out the value on the right of the equals sign first. Does this line show anything on screen?
Explanation: Assignment attaches the name total to the product. Nothing is printed, and an int and a float multiply without error.

### Question
Which of these is a str?
- [ ] 12
- [ ] 4.5
- [x] "12"
Hint: Look for the one written the way Python writes text.
Explanation: Quotation marks make the value text, even if it looks like a number.

=== LESSON ===
type: exercise
title: Price list
goal: Write a short program that totals a small price list and prints the average price.
steps:
- Create three variables named apples, bread and milk with the prices 2.5, 1.2 and 0.9.
- Compute their total and store it in a variable named total.
- Compute the average price and print it rounded to two decimals.
hints:
- round(value, 2) rounds to two decimals.
---
Use only what this section taught. Write the code in any Python environment and run it.

=== ANSWER KEY ===
\`\`\`python
apples, bread, milk = 2.5, 1.2, 0.9
total = apples + bread + milk
print(round(total / 3, 2))  # 1.53
\`\`\`

The total is 4.6, and 4.6 / 3 is 1.5333..., which rounds to 1.53.

=== END ===`;

export const FORMAT_SPEC = `FILE FORMAT (CourseHub Course Markdown, version 1)

The file is plain text made of these parts, in this order.

1. The header. It starts with the line "=== COURSEHUB COURSE v1 ===", then these settings, one per line as "key: value":
   title:     required. The course title.
   subtitle:  one line saying what the learner can do afterwards.
   code:      two capital letters, for the certificate (for example IP).
   author:    optional. Credited as the source of lessons that don't name one.
   reward:    "Reward title | why it matters". The real-world reward the learner promised themselves for finishing. The "| why" part is optional.
   pass:      optional, 1 to 100. If set, a check counts only at that score and an exercise only when every step is ticked.

2. Sections. Each starts with a line "=== SECTION: Section title ===". A course has 2 to ${LIMITS.sections} sections.

3. Lessons. Each starts with a line "=== LESSON ===", followed by its settings ("key: value" lines), then a line of three dashes ("---"), then the lesson text. Four types:

   type: reading
     title:   required.
     lede:    one-sentence summary shown above the text.
     sources: required list, one per line: "- Name | https://link". Every work the lesson's facts, formulas, methods and examples come from, named with its author or publisher. Leave the link out only for a book or standard that isn't online.
     links:   optional further reading, a list, one per line: "- [Label](https://link) | kind" where kind is article, pdf, docs, video or book.
     Text:    the lesson, in Markdown (see "Writing the text").

   type: video
     title:    required.
     youtube:  the 11-character YouTube id or the full link of a video you have confirmed exists.
     start:    optional, seconds into the video.
     focus:    optional list of things to watch for, one per line starting with "- ".
     source:   "Channel or author | https://link".
     sources:  list, as for a reading, for anything in your notes that isn't from the video.
     Text:     short notes shown under the video, in Markdown.

   type: check   (a quiz; it has no other text)
     title:   required.
     sources: only if a question uses something the section's lessons don't already credit.
     Then, after the three dashes, 3 to 6 questions, each written as:
       ### Question
       The question text on one or more lines.
       - [ ] a wrong option
       - [x] the one correct option
       - [ ] another wrong option
       Hint: one or two sentences that point to the idea or first step without giving the answer away.
       Explanation: why the answer is right and what the tempting wrong ones get wrong.
     Rules: 2 to 5 options per question (4 is best), exactly one marked "[x]", a Hint (300 characters at most) and an Explanation for every question.
     Write questions, options, hints and explanations as plain text: no Markdown, no LaTeX (use Unicode such as x², ≤, π, √).

   type: exercise
     title:   required.
     goal:    required. What the learner will have done at the end.
     steps:   required list, one step per line starting with "- ". 3 to 8 concrete steps.
     hints:   optional list.
     sources: only for data or a method the section's lessons don't already credit.
     Text:    the setup (data, scenario, "Given:"), in Markdown.
     Then, on its own line, "=== ANSWER KEY ===" followed by the worked solution. The learner sees it only after they finish the steps. Always include one.

4. The last line of the file: "=== END ===".

Writing the text of reading, video and exercise lessons:
- Markdown with GitHub extensions: ## and ### headings (never a single #, the lesson title is already shown), paragraphs, bullet and numbered lists, **bold**, *italic*, \`inline code\`, fenced code blocks with a language (\`\`\`python), tables, links.
- Maths in LaTeX: $x^2$ inline and $$ ... $$ on its own lines for display equations. Write LaTeX normally with single backslashes.
- A paragraph that starts with "**Key result.**" is shown as a highlighted callout. Use it for the one idea to remember.
- Do not use HTML tags, images, MDX, JSX or {curly-brace} expressions: they are removed or rejected.
- No line of the text may start with "===".
- Each lesson is at most ${LIMITS.lessonChars.toLocaleString("en-US")} characters, and a whole course at most ${LIMITS.lessons} lessons.
- Lesson ids are made automatically: do not write "id:".`;

/** The message the learner sends back to their AI when CourseHub found problems in its file. */
export function fixRequest(problems: { where?: string; message: string }[], limit = 25): string {
  const list = problems.slice(0, limit).map((p, i) => `${i + 1}. ${p.where ? `${p.where}: ` : ""}${p.message}`).join("\n");
  const more = problems.length > limit ? `\n(${problems.length - limit} more problems are not shown. Fix these first.)` : "";
  return `CourseHub could not import the file you wrote. These are the problems it found:

${list}${more}

Please fix them and reply with ONLY the lessons that need correcting, each one complete from its "=== LESSON ===" line to its last line, and keeping the same "title:" so CourseHub knows which lesson it replaces. Put them in one code block fenced with four backticks. Do not repeat lessons that had no problem. If the problem is in the header or is a missing "=== END ===", reply with just that part. If the file was cut off, continue from the first lesson that is missing, in the same format, and end with "=== END ===".`;
}

export type PromptOptions = { topic?: string };

/** The full prompt, with the topic filled in when the learner typed one. */
export function buildPrompt({ topic = "" }: PromptOptions = {}): string {
  const t = topic.trim().replace(/\s+/g, " ").slice(0, 300);
  return `You are an expert teacher and instructional designer. Together we will build a complete self-study course for the CourseHub app. You work in two phases: first you interview me, then you write the course in CourseHub's file format. Do not skip the interview and do not start writing the course until I approve the outline.

${t ? `MY TOPIC: ${t}\n` : "MY TOPIC: (I'll tell you in my first reply if it isn't below. Ask me for it first.)\n"}
PHASE 1: INTERVIEW

Ask me your questions in ONE message, numbered, short, each with a suggested default I can accept by saying "default". Then stop and wait. Cover:
1. The exact topic and what is inside and outside its scope.
2. Who I am: what I already know, what I'm missing, and the level the course should start and end at.
3. Why I'm learning it and what I want to be able to DO when I finish (a job task, an exam, a project, curiosity).
4. Depth and size: how many sections and roughly how many lessons (a typical course has 4 to 10 sections of 4 to 8 lessons), and how demanding it should be.
5. How I like to learn: more theory or more worked examples, how much maths, which programming language or tools to use (if relevant), formal or conversational tone, and the language to write the course in.
6. The lesson mix: readings, quizzes ("check" lessons) and hands-on exercises. Offer video lessons ONLY if you can browse the web and confirm that each video exists and covers the point. If you can't, tell me you will use readings instead, because made-up video links are the most common failure.
7. Sources: whether to cite particular books, standards, docs or authors, and anything to avoid.
8. The real-world reward I'll give myself when I finish (for example "dinner out" or "a new keyboard") and whether I want a pass mark for quizzes and exercises.
9. Anything else that would make the course fit me better.
Adapt the questions to my topic: ask what an expert teacher of THIS subject would need to know, not generic filler. If my answers leave something important unclear, ask one short follow-up round, then move on.

PHASE 2: OUTLINE, THEN THE FILE

1. Show an outline: the title, subtitle, reward, and every section with its lessons listed as "type: title". Each section should build on the one before, and end with a check and then an exercise that uses what the section taught. Ask me to reply "OK" or tell you what to change. Revise until I approve. Only then write the file.
2. Write the course in the file format below, and in no other format.

${FORMAT_SPEC}

A COMPLETE EXAMPLE (a short course, to show the exact shape; yours will be longer):

${EXAMPLE_COURSE}

HOW TO DELIVER THE FILE
- Put the file inside ONE code block fenced with four backticks (\`\`\`\`) so I can copy it with one click. Nothing but the file inside the block.
- A long course won't fit in one reply. Write about 2 sections per reply. If you haven't finished, end the block with the line "=== TO BE CONTINUED ===" and tell me, outside the block, to say "continue". In your next reply, carry on from the next lesson in a new block: do NOT repeat the header or any earlier lesson. Only the last block ends with "=== END ===".
- I will paste all the blocks, in order, into CourseHub. If CourseHub reports a problem, I'll send you its message: reply with only the corrected lessons, each complete from its "=== LESSON ===" line, and keep the same "title:" so I can see which one it replaces.
- Outside the code blocks, keep your messages brief. No emoji anywhere.

QUALITY BAR (this is what makes the course good, so follow it carefully)
- Teach, don't summarise. A reading is 500 to 1,000 words of real explanation: define terms when first used, give the intuition, then a worked example with actual numbers or code, then the common mistake.
- Start each section from what I already know and build up. Don't use a term before it's introduced. Don't pad with introductions like "In this lesson we will...".
- Be accurate. If you are not sure of a fact, a number, a formula, a quote or a link, leave it out or say it is approximate. Never invent a URL, a book, a statistic or a video. A source or link must be something you are confident exists.
- Credit your sources. Every reading and video lists the works its material comes from under "sources:" (the app shows them at the end of the lesson). If you can browse the web, open each page before you cite it. If you can't name a real source for a lesson, tell me in the outline so we can change the lesson, rather than inventing one.
- Quizzes test understanding, not recall of wording: use small calculations, "what happens if", and plausible wrong answers that reflect real misconceptions. Spread the correct answer across positions. The explanation says why the right one is right and why the tempting one is wrong.
- Exercises are real tasks with concrete data or a concrete scenario, steps I can tick off one by one, and an answer key that shows the working. A learner who can't do it should be able to see why from the key.
- Keep each lesson to one idea. Use tables for comparisons, code blocks for code, and display maths for important formulas.
- Do not write durations ("10 min"), dates or deadlines anywhere. No emoji.

BEFORE YOU SEND EACH BLOCK, CHECK
- Every lesson starts with "=== LESSON ===", has a "type:" and "title:", and has the "---" line after its settings.
- Every check question has exactly one "[x]", a "Hint:" and an "Explanation:". Every exercise has "goal:", "steps:" and an "=== ANSWER KEY ===".
- No HTML, images or {curly-brace} expressions in any text, and no text line starts with "===".
- The final block ends with "=== END ===".

Now begin PHASE 1: ask me your questions.`;
}
