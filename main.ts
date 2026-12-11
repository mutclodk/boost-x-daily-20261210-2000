import fs from 'node:fs';
import path from 'node:path';

function fail(message: string): never {
  console.error(`Error: ${message}`);
  process.exit(1);
}

function main(): void {
  const botDir = process.env.MAKEFUN_BOT_DIR || '/bot';
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

  const postsFilePath = path.join(botDir, 'POSTS.json');

  if (!fs.existsSync(postsFilePath)) {
    fail(`POSTS.json not found in bot directory: ${botDir}`);
  }

  let rawContent: string;
  try {
    rawContent = fs.readFileSync(postsFilePath, 'utf-8');
  } catch (err) {
    fail(`Failed to read POSTS.json: ${(err as Error).message}`);
  }

  let data: unknown;
  try {
    data = JSON.parse(rawContent);
  } catch (err) {
    fail(`POSTS.json is not valid JSON: ${(err as Error).message}`);
  }

  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    fail('POSTS.json content must be a JSON object');
  }

  const record = data as Record<string, unknown>;

  if (!Array.isArray(record.posts)) {
    fail("POSTS.json must contain a 'posts' array field");
  }

  const posts = record.posts;

  if (posts.length < 1 || posts.length > 4) {
    fail(`'posts' array must contain between 1 and 4 elements (got ${posts.length})`);
  }

  const postUrlRegex = /^https:\/\/(?:x|twitter)\.com\/([a-zA-Z0-9_]+)\/status\/(\d+)\/?$/;
  let commonHandle: string | null = null;

  for (let i = 0; i < posts.length; i++) {
    const post = posts[i];
    if (typeof post !== 'string') {
      fail(`Post at index ${i} is not a string`);
    }

    const match = postUrlRegex.exec(post);
    if (!match) {
      fail(
        `Post at index ${i} ("${post}") is invalid. Must match https://x.com/<handle>/status/<numeric id> or https://twitter.com/<handle>/status/<numeric id>`
      );
    }

    const handle = match[1];
    if (commonHandle === null) {
      commonHandle = handle;
    } else if (commonHandle.toLowerCase() !== handle.toLowerCase()) {
      fail(
        `All posts must share the same handle (case-insensitive). Found handle "${handle}" which does not match "${commonHandle}"`
      );
    }
  }

  const seen = new Set<string>();
  for (let i = 0; i < posts.length; i++) {
    const url = (posts[i] as string).replace(/\/$/, '').toLowerCase();
    if (seen.has(url)) {
      fail(`Duplicate post URL at index ${i}: "${posts[i]}"`);
    }
    seen.add(url);
  }

  try {
    fs.mkdirSync(outputDir, { recursive: true });
    const outputPath = path.join(outputDir, 'POSTS.json');
    fs.copyFileSync(postsFilePath, outputPath);
  } catch (err) {
    fail(`Failed to copy POSTS.json to output directory "${outputDir}": ${(err as Error).message}`);
  }

  console.log(`Successfully delivered ${posts.length} post(s) to ${outputDir}`);
  process.exit(0);
}

main();
