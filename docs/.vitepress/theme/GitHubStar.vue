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
        d="M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z"
      />
    </svg>
    <span class="gh-star-label">Star</span>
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

@media (max-width: 768px) {
  .gh-star-label {
    display: none;
  }
}
</style>
