import type { ComponentDef } from './_types';

export const typewriter: ComponentDef = {
  name: 'Typewriter',
  slug: 'typewriter',
  tag: 'arc-typewriter',
  tier: 'typography',
  interactivity: 'interactive',
  replayable: true,
  description: 'Types out its text one character at a time, with a blinking cursor.',

  overview: `Typewriter reveals its \`text\` one character at a time. A \`setTimeout\` chain drives it.

\`speed\` is milliseconds per character (50 by default, about 20 characters a second), and \`delay\` holds the start so several typewriters can run in sequence. With \`loop\`, the text clears after \`pause-end\` (2 seconds by default) and types again, for rotating taglines.

\`replay()\` restarts the animation from the beginning. Use it for a "watch again" control, or to run a one-shot reveal again after the content around it changes. Called mid-type, it cancels the pending step first, so two sequences never run at once.

A blinking \`|\` cursor in \`--accent-primary\` is on by default, and \`no-cursor\` turns it off. Once typing finishes, the cursor fades out after 3 seconds, or keeps blinking with \`loop\`. Under \`prefers-reduced-motion\` the full text shows at once.`,

  features: [
    'Fires `arc-complete` when typing finishes',
    'Slices by Unicode code points so emoji and surrogate pairs never split mid-character',
    'Renders the full text immediately in a visually hidden element for screen readers while marking the animated text `aria-hidden="true"`',
    'Inherits its font from the parent',
  ],

  guidelines: {
    do: [
      'Use it in hero sections and on landing pages',
      'Set `speed` between 30 and 80ms for typing that looks natural',
      'Use `delay` to run several typewriters one after another',
      'Keep important headings concise. Screen readers receive the full text immediately even while the animation runs',
    ],
    dont: [
      "Don't use it for text readers need to read right away. The animation holds it back",
      "Don't run more than two or three typewriters at once",
      "Don't set `speed` below 20ms. It reads as a flash, not typing",
      "Don't loop long paragraphs",
    ],
  },

  previewHtml: `<arc-typewriter text="This line types itself one character at a time." speed="60" cursor></arc-typewriter>`,

  tabs: [
    {
      label: 'Web Component',
      lang: 'html',
      code: `<!-- Simple typewriter -->
<arc-typewriter text="This line types itself one character at a time." speed="60" cursor></arc-typewriter>

<!-- With delay and loop -->
<arc-typewriter
  text="Import one component or the whole package."
  speed="40"
  delay="500"
  loop
  pause-end="3000"
></arc-typewriter>

<!-- No cursor -->
<arc-typewriter text="Plain text without a blinking cursor." no-cursor></arc-typewriter>`,
    },
    {
      label: 'React',
      lang: 'tsx',
      code: `import { Typewriter } from '@arclux/arc-ui-react/Typewriter';

function Hero() {
  return (
    <div>
      <h1>
        <Typewriter
          text="This line types itself one character at a time."
          speed={60}
          cursor
          onArcComplete={() => console.log('done')}
        />
      </h1>
      <Typewriter
        text="Import one component or the whole package."
        speed={40}
        delay={1800}
        loop
        pauseEnd={3000}
      />
    </div>
  );
}`,
    },
    {
      label: 'Vue',
      lang: 'html',
      code: `<script setup>
import Typewriter from '@arclux/arc-ui-vue/Typewriter';

function onComplete() {
  console.log('Typing finished');
}
</script>

<template>
  <h1>
    <Typewriter
      text="This line types itself one character at a time."
      :speed="60"
      cursor
      @arc-complete="onComplete"
    />
  </h1>
</template>`,
    },
    {
      label: 'Svelte',
      lang: 'html',
      code: `<script>
  import Typewriter from '@arclux/arc-ui-svelte/Typewriter';
</script>

<h1>
  <Typewriter
    text="This line types itself one character at a time."
    speed={60}
    cursor
    onarc-complete={() => console.log('done')}
  />
</h1>`,
    },
    {
      label: 'Angular',
      lang: 'ts',
      code: `import { Component } from '@angular/core';
import { Typewriter } from '@arclux/arc-ui-angular/Typewriter';

@Component({
  imports: [Typewriter],
  template: \`
    <h1>
      <arc-typewriter
        text="This line types itself one character at a time."
        [speed]="60"
        cursor
        (arc-complete)="onComplete()"
      />
    </h1>
  \`,
})
export class HeroComponent {
  onComplete() {
    console.log('Typing finished');
  }
}`,
    },
    {
      label: 'Solid',
      lang: 'tsx',
      code: `import { Typewriter } from '@arclux/arc-ui-solid/Typewriter';

function Hero() {
  return (
    <h1>
      <Typewriter
        text="This line types itself one character at a time."
        speed={60}
        cursor
      />
    </h1>
  );
}`,
    },
    {
      label: 'Preact',
      lang: 'tsx',
      code: `import { Typewriter } from '@arclux/arc-ui-preact/Typewriter';

function Hero() {
  return (
    <h1>
      <Typewriter
        text="This line types itself one character at a time."
        speed={60}
        cursor
      />
    </h1>
  );
}`,
    },
  ],

  seeAlso: ['text', 'animated-number', 'marquee'],
};
