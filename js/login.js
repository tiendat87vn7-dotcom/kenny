import {
    auth,
    db,
    signInWithEmailAndPassword,
    setPersistence,
    browserLocalPersistence,
    doc,
    getDoc
} from "./firebase.js";

const loginForm = document.getElementById("loginForm");

// Cho phép mọi tài khoản hiện/ẩn mật khẩu ngay trên trang đăng nhập.
const loginPasswordInput = document.getElementById("password");
const toggleLoginPassword = document.getElementById("toggleLoginPassword");

if (loginPasswordInput && toggleLoginPassword) {
    toggleLoginPassword.addEventListener("click", () => {
        const shouldShow = loginPasswordInput.type === "password";
        loginPasswordInput.type = shouldShow ? "text" : "password";
        toggleLoginPassword.setAttribute("aria-pressed", String(shouldShow));
        toggleLoginPassword.setAttribute(
            "aria-label",
            shouldShow ? "Ẩn mật khẩu" : "Hiện mật khẩu"
        );
        toggleLoginPassword.setAttribute(
            "title",
            shouldShow ? "Ẩn mật khẩu" : "Hiện mật khẩu"
        );
    });
}

loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const identifier = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value;
    const error = document.getElementById("loginError");

    error.textContent = "";

    if (!identifier) {
        error.textContent = "Vui lòng nhập email hoặc tên đăng nhập.";
        return;
    }

    // Tương thích cả hai cách đăng nhập:
    // - Email Admin cũ: dùng nguyên email đã đăng ký trên Firebase.
    // - Username mới: chuyển thành email nội bộ của Kenny.
    let loginEmail = identifier;

    if (!identifier.includes("@")) {
        const username = identifier.toLowerCase();

        if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
            error.textContent = "Tên đăng nhập phải có 3–30 ký tự: chữ cái không dấu, số, dấu chấm, gạch dưới hoặc gạch ngang.";
            return;
        }

        loginEmail = `${username}@login.kenny.invalid`;
    }

    try {
        await setPersistence(auth, browserLocalPersistence);

        const credential = await signInWithEmailAndPassword(
            auth,
            loginEmail,
            password
        );

        const user = credential.user;
        const roleRef = doc(db, "roles", user.uid);
        const roleSnapshot = await getDoc(roleRef);

        const roleData = roleSnapshot.exists()
            ? roleSnapshot.data()
            : {};

        const role = roleData.role === "admin" ? "admin" : "member";

        sessionStorage.setItem("kennyLoggedIn", "true");
        sessionStorage.setItem("kennyUserRole", role);
        sessionStorage.setItem("kennyUserId", user.uid);
        sessionStorage.setItem(
            "kennyCurrentMemberId",
            role === "member" ? (roleData.memberId || "") : ""
        );

        window.location.href = "family.html";

    } catch (err) {
        console.error("Login error:", err);

        if (
            err.code === "auth/invalid-credential" ||
            err.code === "auth/wrong-password" ||
            err.code === "auth/user-not-found"
        ) {
            error.textContent = "Email/tên đăng nhập hoặc mật khẩu không chính xác.";
        } else if (err.code === "auth/invalid-email") {
            error.textContent = "Email hoặc tên đăng nhập không hợp lệ.";
        } else if (err.code === "auth/too-many-requests") {
            error.textContent = "Bạn đã thử đăng nhập quá nhiều lần. Vui lòng đợi một lúc rồi thử lại.";
        } else {
            error.textContent = "Đăng nhập thất bại. Vui lòng thử lại.";
        }
    }
});
