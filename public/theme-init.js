;(function () {
  try {
    var savedTheme = window.localStorage.getItem('site-theme')
    if (savedTheme === 'dark' || savedTheme === 'light') {
      document.documentElement.dataset.theme = savedTheme
      document.documentElement.style.colorScheme = savedTheme
    }
  } catch (error) {
    // Keep the default light theme when storage is unavailable.
  }
})()
