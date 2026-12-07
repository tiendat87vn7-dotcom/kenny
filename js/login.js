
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

    const email = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value;
    const error = document.getElementById("loginError");

    error.textContent = "";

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
            error.textContent = "Email hoặc mật khẩu không chính xác.";
        } else if (err.code === "auth/invalid-email") {
            error.textContent = "Địa chỉ email không hợp lệ.";
        } else {
            error.textContent = "Đăng nhập thất bại. Vui lòng thử lại.";
        }
    }
});
