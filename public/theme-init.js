;(function () {
  try {
    var savedTheme = window.localStorage.getItem('site-theme')
    if (savedTheme === 'dark' || savedTheme === 'light' || savedTheme === 'newyear') {
      document.documentElement.dataset.theme = savedTheme
      document.documentElement.style.colorScheme = savedTheme === 'light' ? 'light' : 'dark'
    }
  } catch (error) {
    // Keep the default light theme when storage is unavailable.
  }
})()
