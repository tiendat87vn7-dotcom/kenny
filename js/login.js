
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

loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const username = document.getElementById("username").value.trim().toLowerCase();
    const email = `${username}@login.kenny.invalid`;
    const password = document.getElementById("password").value;
    const error = document.getElementById("loginError");

    error.textContent = "";

    if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
        error.textContent = "Tên đăng nhập phải có 3–30 ký tự: chữ cái không dấu, số, dấu chấm, gạch dưới hoặc gạch ngang.";
        return;
    }

    try {
        // Giữ phiên đăng nhập sau khi đóng và mở lại trình duyệt.
        await setPersistence(auth, browserLocalPersistence);

        const credential = await signInWithEmailAndPassword(
            auth,
            email,
            password
        );

        const user = credential.user;

        const roleRef = doc(db, "roles", user.uid);
        const roleSnapshot = await getDoc(roleRef);

        const roleData = roleSnapshot.exists()
            ? roleSnapshot.data()
            : {};

        const role = roleData.role === "admin"
            ? "admin"
            : "member";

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

        if (err.code === "auth/invalid-credential") {
            error.textContent = "Tên đăng nhập hoặc mật khẩu không chính xác.";
        } else if (err.code === "auth/invalid-email") {
            error.textContent = "Tên đăng nhập không hợp lệ. Chỉ dùng chữ cái, số, dấu chấm, gạch dưới hoặc gạch ngang.";
        } else {
            error.textContent = "Đăng nhập thất bại. Vui lòng thử lại.";
        }
    }
});
