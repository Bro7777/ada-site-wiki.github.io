import DefaultTheme from 'vitepress/theme'
import CourseMap from './CourseMap.vue'
import './custom.css'

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component('CourseMap', CourseMap)
  },
}
