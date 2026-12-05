import {
    auth,
    db,
    signInWithEmailAndPassword,
    doc,
    getDoc
} from "./firebase.js";

const loginForm = document.getElementById("loginForm");

if (loginForm) {
    loginForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const email = document.getElementById("username").value.trim();
        const password = document.getElementById("password").value;
        const error = document.getElementById("loginError");

        error.textContent = "";

        try {
            const credential = await signInWithEmailAndPassword(
                auth,
                email,
                password
            );

            const user = credential.user;

            const roleRef = doc(db, "roles", user.uid);
            const roleSnapshot = await getDoc(roleRef);

            const role = roleSnapshot.exists() &&
                roleSnapshot.data().role === "admin"
                ? "admin"
                : "member";

            sessionStorage.setItem("kennyLoggedIn", "true");
            sessionStorage.setItem("kennyUserRole", role);
            sessionStorage.setItem("kennyUserId", user.uid);

            window.location.href = "family.html";

        } catch (err) {
            console.error("Login error:", err);

            if (
                err.code === "auth/invalid-credential" ||
                err.code === "auth/wrong-password" ||
                err.code === "auth/user-not-found"
            ) {
                error.textContent = "Email hoặc mật khẩu không chính xác.";
            } else {
                error.textContent = "Đăng nhập thất bại. Vui lòng thử lại.";
            }
        }
    });
}
