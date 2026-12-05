
const loginForm = document.getElementById("loginForm");

loginForm.addEventListener("submit", function (event) {
    event.preventDefault();

    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value;
    const error = document.getElementById("loginError");

    error.textContent = "";

    // Tài khoản demo
    const correctUsername = "admin";
    const correctPassword = "123456";

    if (
        username === correctUsername &&
        password === correctPassword
    ) {
        sessionStorage.setItem("kennyLoggedIn", "true");
        window.location.href = "family.html";
    } else {
        error.textContent = "Username or password is incorrect.";
    }
});
