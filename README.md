**FIRST LIGHT Stage 2 test target.** This repository is an independent test target for [FIRST LIGHT](https://github.com/abhixhek7/first-light). It is a separate copy of `toss/es-toolkit` at commit `84ae12b596ffd2460eddc4f9691fa4cb44d886e2`, distributed under the [MIT license](./LICENSE) with the [upstream notices](./NOTICE) retained.

Packaging excluded upstream CI and editor/agent integrations. The library source is unchanged; the verification setup is local to this copy and makes no changes upstream. Tirion and ChatGPT authored the target CI; Codex operates and reviews it. The links and instructions in the original README below refer to upstream es-toolkit.

---

## Target quality checks

PRs run lint, typechecking and Vitest with coverage. Only a verified push to trusted `main` starts the SonarQube Cloud scan on a fresh runner. Its source scope is the repository root, including benchmarks and their bundle-size specs. Co-located `src/**/*.spec.ts` files and the `tests` tree are test inputs instead. Scan scope is broader than coverage. Vitest reports coverage for non-spec files in `src`, the add performance benchmark and its harness. It excludes benchmarks and `tests/types` from test discovery.

Keep automatic analysis off. Its initial gate was `NONE`, not a pass. For each authorized main run, follow the scanner's compute task to its analysis ID. Match that ID to the analysis key and pushed revision in `api/project_analyses/search` for `abhixhek7_first-light-target` on `main`. Query `api/qualitygates/project_status` with that `analysisId` and require `projectStatus.status` to be `OK` under the unchanged Sonar way gate (ID 9). A missing job, task, revision match or computed gate leaves the run unverified. A main result does not validate a candidate PR.

---

![](./docs/public/og.png)

# es-toolkit &middot; [![MIT License](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/toss/es-toolkit/blob/main/LICENSE) [![codecov](https://codecov.io/gh/toss/es-toolkit/graph/badge.svg?token=8N5S3AR3C7)](https://codecov.io/gh/toss/es-toolkit) [![NPM badge](https://img.shields.io/npm/v/es-toolkit?logo=npm)](https://www.npmjs.com/package/es-toolkit) [![JSR badge](https://jsr.io/badges/@es-toolkit/es-toolkit)](https://jsr.io/@es-toolkit/es-toolkit) [![Discord Badge](https://discord.com/api/guilds/1281071127052943361/widget.png?style=shield)](https://discord.gg/vGXbVjP2nY)

English | [한국어](https://github.com/toss/es-toolkit/blob/main/README-ko_kr.md) | [简体中文](https://github.com/toss/es-toolkit/blob/main/README-zh_hans.md) | [日本語](https://github.com/toss/es-toolkit/blob/main/README-ja_jp.md)

es-toolkit is a state-of-the-art, high-performance JavaScript utility library with a small bundle size and strong type annotations.

- es-toolkit offers a variety of everyday utility functions with modern implementations, such as [debounce](https://es-toolkit.dev/reference/function/debounce.html), [delay](https://es-toolkit.dev/reference/promise/delay.html), [chunk](https://es-toolkit.dev/reference/array/chunk.html), [sum](https://es-toolkit.dev/reference/math/sum.html), and [pick](https://es-toolkit.dev/reference/object/pick.html).
- Designed with performance in mind, es-toolkit achieves [2-3× better performance](https://es-toolkit.dev/performance.html) in modern JavaScript environments.
- es-toolkit supports tree shaking out of the box, and [reduces JavaScript code by up to 97%](https://es-toolkit.dev/bundle-size.html) compared to other libraries.
- es-toolkit offers a complete compatibility layer to seamlessly replace Lodash, available as [es-toolkit/compat](https://es-toolkit.dev/compatibility.html).
- es-toolkit includes built-in TypeScript support, with straightforward yet robust types. It also provides useful type guards such as [isNotNil](https://es-toolkit.dev/reference/predicate/isNotNil.html).
- es-toolkit is trusted and used by popular open-source projects like [Storybook](https://github.com/storybookjs/storybook/blob/9d862798d666678cc4822e857c00bbd744169ced/code/core/package.json#L358), [Recharts](https://github.com/recharts/recharts/blob/0fa4cc325da403b6fa1c6be0f820896ed92f806a/package.json#L94), [ink](https://github.com/vadimdemedes/ink/blob/2090ad9779be59dea71d173eb49785b7bd4495d0/package.json#L55), and [CKEditor](https://github.com/ckeditor/ckeditor5/blob/60d5fac804643cb4d359767ee2f94e3d92d1fcc5/packages/ckeditor5-core/package.json#L53).
- es-toolkit is battle-tested with 100% test coverage, ensuring reliability and robustness.

## Examples

```tsx
// import from '@es-toolkit/es-toolkit' in jsr.
import { chunk, debounce } from 'es-toolkit';

const debouncedLog = debounce(message => {
  console.log(message);
}, 300);

// This call will be debounced
debouncedLog('Hello, world!');

const array = [1, 2, 3, 4, 5, 6];
const chunkedArray = chunk(array, 2);

console.log(chunkedArray);
// Output: [[1, 2], [3, 4], [5, 6]]
```

## AI Integration

es-toolkit provides [Agent Skills](https://skills.sh) for AI coding tools like Claude Code, Cursor, and Copilot.

```bash
npx skills add toss/es-toolkit
```

For Claude Code, you can also install via the plugin marketplace:

```
/plugin marketplace add toss/es-toolkit
/plugin install es-toolkit@es-toolkit-plugin
```

For more details, see the [AI Integration guide](https://es-toolkit.dev/ai-integration.html).

## Contributing

We welcome contributions from everyone in the community. Read below for a detailed contribution guide.

[CONTRIBUTING](https://github.com/toss/es-toolkit/blob/main/.github/CONTRIBUTING.md)

## License

MIT © Viva Republica, Inc. See [LICENSE](./LICENSE) for details.

<a title="Toss" href="https://toss.im">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://static.toss.im/logos/png/4x/logo-toss-reverse.png">
    <img alt="Toss" src="https://static.toss.im/logos/png/4x/logo-toss.png" width="100">
  </picture>
</a>
