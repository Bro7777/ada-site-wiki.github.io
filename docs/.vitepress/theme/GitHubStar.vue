<script setup>
import { onMounted, ref } from 'vue'

const REPO = 'ada-site-wiki/ada-site-wiki.github.io'
const CACHE_KEY = 'gh-stars-cache'
const stars = ref(null)

onMounted(async () => {
  try {
    const cached = sessionStorage.getItem(CACHE_KEY)
    if (cached !== null) {
      stars.value = Number(cached)
      return
    }
    const res = await fetch(`https://api.github.com/repos/${REPO}`)
    if (!res.ok) return
    const data = await res.json()
    if (typeof data.stargazers_count === 'number') {
      stars.value = data.stargazers_count
      sessionStorage.setItem(CACHE_KEY, String(data.stargazers_count))
    }
  } catch {
    // ignore network errors
  }
})
</script>

<template>
  <a
    class="gh-star-link"
    :href="`https://github.com/${REPO}`"
    target="_blank"
    rel="noopener noreferrer"
    aria-label="Star ADA SITE Wiki on GitHub"
    title="Star on GitHub"
  >
    <svg
      class="gh-star-icon"
      viewBox="0 0 16 16"
      width="14"
      height="14"
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z"
      />
    </svg>
    <svg
      class="gh-star-icon"
      viewBox="0 0 16 16"
      width="14"
      height="14"
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        d="M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z"
      />
    </svg>
    <span v-if="stars !== null" class="gh-star-count">{{ stars }}</span>
  </a>
</template>

<style scoped>
.gh-star-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-left: 12px;
  padding: 4px 10px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  font-size: 13px;
  font-weight: 500;
  line-height: 1.2;
  text-decoration: none;
  white-space: nowrap;
  transition: border-color 0.2s, color 0.2s;
}

.gh-star-link:hover {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
}

.gh-star-icon {
  flex-shrink: 0;
  color: var(--vp-c-text-2);
}

.gh-star-link:hover .gh-star-icon {
  color: currentColor;
}

.gh-star-count {
  padding-left: 6px;
  border-left: 1px solid var(--vp-c-divider);
  color: var(--vp-c-text-2);
  font-variant-numeric: tabular-nums;
}
</style>
