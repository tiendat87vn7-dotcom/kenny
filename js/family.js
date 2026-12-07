
/* =====================================================
   KENNY FAMILY TREE
   FILE: js/family.js
   Phiên bản đồng bộ Firebase Firestore
   ===================================================== */


/* =====================================================
   1. FIREBASE IMPORTS
   ===================================================== */

import {
    auth,
    db,
    accountCreatorAuth,
    createUserWithEmailAndPassword,
    deleteUser,
    EmailAuthProvider,
    reauthenticateWithCredential,
    updateEmail,
    updatePassword,
    onAuthStateChanged,
    doc,
    getDoc,
    collection,
    getDocs,
    query,
    where,
    setDoc,
    deleteDoc,
    signOut
} from "./firebase.js";


/* =====================================================
   2. GENERAL SETTINGS
   ===================================================== */

const STORAGE_KEY = "kennyFamilyMembers";
const ROLE_STORAGE_KEY = "kennyMemberPermissions";
const MEMORY_STORAGE_KEY = "kennyFamilyMemories";
const OTHER_TREES_STORAGE_KEY = "kennyOtherFamilyTrees";

const $ = id => document.getElementById(id);

let members = [];
let allFamilyMembers = [];
let memories = [];
let otherTrees = []; // Giữ nguyên dữ liệu cũ, không dùng làm hai gia phả chính.
let familyTrees = [];
let roleAccounts = [];
let currentRoleData = {};
let activeTreeId = "tree_pham";

let currentPhoto = "";
let overviewBannerData = "";
let firebaseInitialized = false;
let currentUser = null;

let backupData = null;

const pageTitles = {
    overview: {
        title: "Tổng quan",
        subtitle: "Tổng quan về gia đình"
    },
    tree: {
        title: "Sơ đồ gia phả",
        subtitle: "Khám phá các thế hệ trong gia đình"
    },
    members: {
        title: "Thành viên",
        subtitle: "Quản lý các thành viên trong gia đình"
    },
    memories: {
        title: "Kỷ niệm gia đình",
        subtitle: "Hình ảnh, sự kiện và khoảnh khắc gia đình"
    },
    settings: {
        title: "Cài đặt",
        subtitle: "Quản lý thông tin gia đình"
    },
    other: {
        title: "Gia phả",
        subtitle: "Chọn gia phả họ Phạm hoặc gia phả họ Nguyễn"
    }
};


/* =====================================================
   3. GENERAL HELPERS
   ===================================================== */

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}


function generateId(prefix = "item") {
    return `${prefix}_${Date.now()}_${Math.random()
        .toString(36)
        .slice(2, 9)}`;
}


function getMember(id) {
    return members.find(
        member => String(member.id) === String(id)
    );
}


function getMemberName(id) {
    return getMember(id)?.fullName || "Chưa xác định";
}


function birthPeriodFromDate(date) {
    if (!date) return "";

    const year = Number(String(date).slice(0, 4));

    if (!Number.isFinite(year) || year < 1000) {
        return "";
    }

    const start = Math.floor(year / 10) * 10;

    return `${start}-${start + 9}`;
}


function getBirthDisplay(member) {
    if (member.dateOfBirth) {
        return formatDate(member.dateOfBirth);
    }

    if (member.birthPeriod === "before-1800") {
        return "Trước năm 1800";
    }

    return member.birthPeriod || "—";
}


function formatDate(date) {
    if (!date) return "—";

    const parsedDate = new Date(date + "T00:00:00");

    if (Number.isNaN(parsedDate.getTime())) {
        return "—";
    }

    return parsedDate.toLocaleDateString("vi-VN");
}


function getInitials(name) {
    if (!name) return "?";

    return name
        .trim()
        .split(/\s+/)
        .slice(-2)
        .map(word => word.charAt(0).toUpperCase())
        .join("");
}


function createAvatar(member, size = "") {
    const className = size
        ? `avatar ${size}`
        : "avatar";

    if (member.photo) {
        return `
            <img
                class="${className}"
                src="${escapeHTML(member.photo)}"
                alt="${escapeHTML(member.fullName)}"
            >
        `;
    }

    return `
        <div class="${className} avatar-placeholder">
            ${escapeHTML(getInitials(member.fullName))}
        </div>
    `;
}


/* =====================================================
   4. FIRESTORE DATA
   ===================================================== */

async function loadCollection(collectionName) {
    const snapshot = await getDocs(
        collection(db, collectionName)
    );

    return snapshot.docs.map(document => ({
        ...document.data(),
        id: document.id
    }));
}


const DEFAULT_FAMILY_TREES = [
    { id: "tree_pham", name: "Gia phả họ Phạm", description: "Gia phả hiện tại — giữ nguyên toàn bộ dữ liệu đang có." },
    { id: "tree_nguyen", name: "Gia Phả họ Nguyễn", description: "Gia phả mới, dữ liệu riêng biệt." }
];

function getAllowedTreeIds() {
    if (isAdmin()) return DEFAULT_FAMILY_TREES.map(tree => tree.id);
    return Array.isArray(currentRoleData.viewTreeIds)
        ? currentRoleData.viewTreeIds.filter(id => DEFAULT_FAMILY_TREES.some(tree => tree.id === id))
        : [];
}

function canViewTree(treeId) {
    return isAdmin() || getAllowedTreeIds().includes(String(treeId));
}

function canAddToTree(treeId) {
    if (isAdmin()) return true;
    return Array.isArray(currentRoleData.addTreeIds) && currentRoleData.addTreeIds.includes(String(treeId));
}

function applyActiveTreeLabels() {
    const selectedTree = familyTrees.find(tree => tree.id === activeTreeId)
        || DEFAULT_FAMILY_TREES.find(tree => tree.id === activeTreeId);
    if (!selectedTree) return;
    pageTitles.tree.title = selectedTree.name;
    pageTitles.tree.subtitle = `Sơ đồ các thế hệ trong ${selectedTree.name}`;
    pageTitles.members.title = `Thành viên — ${selectedTree.name}`;
    pageTitles.members.subtitle = `Danh sách thành viên thuộc ${selectedTree.name}`;
    const overviewDescription = $("overviewTreeDescription");
    if (overviewDescription) overviewDescription.textContent = `Số liệu chỉ thuộc ${selectedTree.name}; không gộp với gia phả còn lại.`;
    renderOverviewTreeSelector();
}

function renderOverviewTreeSelector() {
    const select = $("overviewTreeSelect");
    if (!select) return;
    const visibleTrees = DEFAULT_FAMILY_TREES
        .filter(tree => canViewTree(tree.id))
        .map(tree => familyTrees.find(item => item.id === tree.id) || tree);
    select.innerHTML = visibleTrees.map(tree =>
        `<option value="${escapeHTML(tree.id)}" ${tree.id === activeTreeId ? "selected" : ""}>${escapeHTML(tree.name)}</option>`
    ).join("");
    select.disabled = visibleTrees.length <= 1;
    select.hidden = visibleTrees.length === 0;
}

async function loadMembersForTree(treeId) {
    if (!treeId || !canViewTree(treeId)) {
        members = [];
        activeTreeId = "";
        renderAll();
        return;
    }
    const snapshot = await getDocs(query(
        collection(db, "members"),
        where("treeId", "==", String(treeId))
    ));
    members = snapshot.docs.map(item => ({ ...item.data(), id: item.id })).filter(item => item.fullName);
    // Giữ hồ sơ thành viên gắn với tài khoản từ lần tải đầu tiên để tên trên topbar
    // không biến mất khi chuyển sang một gia phả khác được cấp quyền.
    activeTreeId = String(treeId);
    applyActiveTreeLabels();
    renderAll();
}

const DEFAULT_OVERVIEW_BANNER = "images/family-illustration.png";
const MAX_OVERVIEW_IMAGE_DATA_LENGTH = 700000;

function renderOverviewBanner() {
    const image = $("overviewBannerImage");
    const adminControls = $("overviewBannerAdmin");
    const removeButton = $("overviewBannerRemoveButton");
    if (image) {
        image.onerror = () => {
            image.onerror = null;
            image.src = DEFAULT_OVERVIEW_BANNER;
        };
        image.src = overviewBannerData || DEFAULT_OVERVIEW_BANNER;
    }
    if (adminControls) adminControls.hidden = !isAdmin();
    if (removeButton) removeButton.hidden = !overviewBannerData;
}

async function loadOverviewBanner() {
    try {
        const snapshot = await getDoc(doc(db, "siteSettings", "overviewBanner"));
        overviewBannerData = snapshot.exists() && typeof snapshot.data().imageData === "string"
            ? snapshot.data().imageData
            : "";
    } catch (error) {
        // Until the matching Firestore rule is published, continue showing the bundled default image.
        console.warn("Không thể tải ảnh Tổng Quan từ Firestore:", error);
        overviewBannerData = "";
    }
    renderOverviewBanner();
}

async function compressOverviewImage(file) {
    if (!file || !file.type.startsWith("image/")) {
        throw new Error("Vui lòng chọn một tệp hình ảnh hợp lệ.");
    }
    if (file.size > 12 * 1024 * 1024) {
        throw new Error("Ảnh gốc quá lớn (tối đa 12 MB). Vui lòng chọn ảnh nhỏ hơn.");
    }

    const bitmap = await createImageBitmap(file);
    try {
        const canvas = document.createElement("canvas");
        const maxDimension = 1800;
        const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
        let width = Math.max(1, Math.round(bitmap.width * scale));
        let height = Math.max(1, Math.round(bitmap.height * scale));
        const context = canvas.getContext("2d", { alpha: false });
        if (!context) throw new Error("Trình duyệt không thể xử lý ảnh này.");

        for (let attempt = 0; attempt < 8; attempt++) {
            canvas.width = width;
            canvas.height = height;
            context.fillStyle = "#ffffff";
            context.fillRect(0, 0, width, height);
            context.drawImage(bitmap, 0, 0, width, height);

            const quality = Math.max(0.42, 0.82 - attempt * 0.055);
            const dataUrl = canvas.toDataURL("image/jpeg", quality);
            if (dataUrl.length <= MAX_OVERVIEW_IMAGE_DATA_LENGTH) return dataUrl;

            width = Math.max(480, Math.round(width * 0.82));
            height = Math.max(320, Math.round(height * 0.82));
        }
        throw new Error("Không thể nén ảnh đủ nhỏ để lưu. Hãy chọn ảnh khác có dung lượng hoặc kích thước nhỏ hơn.");
    } finally {
        bitmap.close?.();
    }
}

async function handleOverviewBannerUpload(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!isAdmin()) {
        alert("Chỉ Admin mới được thay đổi ảnh Tổng Quan.");
        return;
    }

    const button = $("overviewBannerUploadButton");
    const status = $("overviewBannerStatus");
    if (button) button.disabled = true;
    if (status) status.textContent = "Đang xử lý và tải ảnh lên...";

    try {
        const imageData = await compressOverviewImage(file);
        await setDoc(doc(db, "siteSettings", "overviewBanner"), {
            imageData,
            updatedAt: new Date().toISOString(),
            updatedBy: auth.currentUser?.uid || ""
        });
        overviewBannerData = imageData;
        renderOverviewBanner();
        if (status) status.textContent = "Đã cập nhật ảnh Tổng Quan.";
    } catch (error) {
        console.error("Lỗi cập nhật ảnh Tổng Quan:", error);
        const message = error.code === "permission-denied"
            ? "Firestore chưa cho phép Admin lưu ảnh. Hãy cập nhật Rules trong file firestore.rules."
            : (error.message || "Không thể cập nhật ảnh.");
        if (status) status.textContent = message;
        alert(message);
    } finally {
        if (button) button.disabled = false;
    }
}

async function handleOverviewBannerReset() {
    if (!isAdmin() || !overviewBannerData) return;
    const confirmed = confirm("Khôi phục ảnh mặc định? Ảnh Admin đã tải lên sẽ bị xóa.");
    if (!confirmed) return;

    const button = $("overviewBannerRemoveButton");
    const status = $("overviewBannerStatus");
    if (button) button.disabled = true;
    if (status) status.textContent = "Đang khôi phục ảnh mặc định...";
    try {
        await deleteDoc(doc(db, "siteSettings", "overviewBanner"));
        overviewBannerData = "";
        renderOverviewBanner();
        if (status) status.textContent = "Đã khôi phục ảnh mặc định.";
    } catch (error) {
        console.error("Lỗi khôi phục ảnh Tổng Quan:", error);
        const message = error.code === "permission-denied"
            ? "Firestore chưa cho phép Admin xóa ảnh. Hãy cập nhật Rules trong file firestore.rules."
            : (error.message || "Không thể khôi phục ảnh mặc định.");
        if (status) status.textContent = message;
        alert(message);
    } finally {
        if (button) button.disabled = false;
    }
}

async function loadFirestoreData() {
    // Gia phả cố định, không cho tạo/xóa thêm để luôn chỉ có đúng hai gia phả.
    if (isAdmin()) {
        for (const tree of DEFAULT_FAMILY_TREES) {
            await setDoc(doc(db, "familyTrees", tree.id), {
                name: tree.name,
                description: tree.description
            }, { merge: true });
        }
        familyTrees = await loadCollection("familyTrees");
        roleAccounts = await loadCollection("roles");

        // Chuyển dữ liệu hiện tại sang Gia phả họ Phạm bằng cách chỉ bổ sung treeId.
        // Không xóa, đổi mã hoặc sửa các thông tin/quan hệ đang có.
        const allMembers = await loadCollection("members");
        for (const member of allMembers) {
            if (member.fullName && !member.treeId) {
                await setDoc(doc(db, "members", String(member.id)), { treeId: "tree_pham" }, { merge: true });
                member.treeId = "tree_pham";
            }
        }
        allFamilyMembers = allMembers.filter(member => member.fullName);
        members = allFamilyMembers.filter(member => member.treeId === activeTreeId);
    } else {
        familyTrees = [];
        roleAccounts = [];
        allFamilyMembers = [];
        const allowed = getAllowedTreeIds();
        for (const treeId of allowed) {
            const snap = await getDoc(doc(db, "familyTrees", treeId));
            if (snap.exists()) familyTrees.push({ id: snap.id, ...snap.data() });
        }
        activeTreeId = allowed[0] || "";
        if (activeTreeId) {
            const snap = await getDocs(query(collection(db, "members"), where("treeId", "==", activeTreeId)));
            members = snap.docs.map(item => ({ ...item.data(), id: item.id })).filter(item => item.fullName);
            allFamilyMembers = members.slice();
        } else {
            members = [];
            allFamilyMembers = [];
        }
    }

    const remoteMemories = await loadCollection("memories");
    memories = remoteMemories.length > 0 ? remoteMemories : readLocalArray(MEMORY_STORAGE_KEY);
    // Legacy collection is intentionally left untouched for backward compatibility.
    otherTrees = await loadCollection("otherTrees");
    applyActiveTreeLabels();
    await loadOverviewBanner();
}

function readLocalArray(key) {
    try {
        const value = JSON.parse(
            localStorage.getItem(key) || "[]"
        );

        return Array.isArray(value) ? value : [];

    } catch (error) {
        console.error("Không thể đọc dữ liệu cũ:", error);
        return [];
    }
}


async function saveDocument(collectionName, item) {
    if (!item || !item.id) throw new Error("Dữ liệu không có mã định danh.");
    const id = String(item.id);
    if (id.includes("/")) throw new Error("Mã dữ liệu không hợp lệ.");

    if (collectionName === "members") {
        if (!isAdmin()) {
            if (!item.treeId || !canAddToTree(item.treeId)) throw new Error("Bạn chưa được cấp quyền thêm thành viên trong gia phả này.");
            if (item.createdByUid !== auth.currentUser?.uid) throw new Error("Không xác minh được tài khoản tạo hồ sơ.");
        }
    } else if (!isAdmin()) {
        throw new Error("Chỉ quản trị viên mới được lưu dữ liệu này.");
    }

    const data = { ...item };
    delete data.id;
    await setDoc(doc(db, collectionName, id), data);
}

async function deleteDocument(collectionName, id) {
    if (!isAdmin()) {
        throw new Error("Chỉ quản trị viên mới được xóa dữ liệu.");
    }

    await deleteDoc(
        doc(db, collectionName, String(id))
    );
}


/* =====================================================
   5. USER ROLE AND PERMISSIONS
   ===================================================== */

function currentRole() {
    return sessionStorage.getItem("kennyUserRole") === "admin"
        ? "admin"
        : "member";
}


function currentMemberId() {
    return sessionStorage.getItem("kennyCurrentMemberId") || "";
}


function isAdmin() {
    return currentRole() === "admin";
}


function getPermissionMap() {
    try {
        const data = JSON.parse(
            localStorage.getItem(ROLE_STORAGE_KEY) || "{}"
        );

        return data && typeof data === "object" ? data : {};

    } catch (error) {
        console.error("Không thể tải dữ liệu phân quyền:", error);
        return {};
    }
}


function savePermissionMap(map) {
    try {
        localStorage.setItem(
            ROLE_STORAGE_KEY,
            JSON.stringify(map)
        );

        return true;

    } catch (error) {
        console.error("Không thể lưu phân quyền:", error);
        alert("Không thể lưu thông tin phân quyền.");
        return false;
    }
}


function canUploadPhotos() {
    if (isAdmin()) return true;

    const id = currentMemberId();

    return Boolean(
        id && getPermissionMap()[id]?.canUploadPhotos
    );
}


/* =====================================================
   6. GENERATION CALCULATION
   ===================================================== */

function calculateGeneration(memberId, visited = new Set()) {
    const member = getMember(memberId);

    if (!member) return 1;

    if (visited.has(String(memberId))) {
        return 1;
    }

    visited.add(String(memberId));

    const father = getMember(member.fatherId);
    const mother = getMember(member.motherId);

    const fatherGeneration = father
        ? calculateGeneration(father.id, new Set(visited))
        : 0;

    const motherGeneration = mother
        ? calculateGeneration(mother.id, new Set(visited))
        : 0;

    return Math.max(
        fatherGeneration,
        motherGeneration
    ) + 1;
}


function getAllGenerations() {
    if (!members.length) return 0;

    return Math.max(
        ...members.map(member =>
            calculateGeneration(member.id)
        )
    );
}


/* =====================================================
   7. DASHBOARD STATISTICS
   ===================================================== */

function renderStatistics() {
    const total = $("totalMembers");
    const generations = $("totalGenerations");
    const living = $("livingMembers");

    const livingCount = members.filter(
        member => !member.dateOfDeath
    ).length;

    if (total) total.textContent = members.length;

    if (generations) {
        generations.textContent = getAllGenerations();
    }

    if (living) living.textContent = livingCount;
}


/* =====================================================
   8. RELATIONSHIP OPTIONS
   ===================================================== */

function renderRelationshipOptions() {
    const fields = [
        {
            id: "fatherId",
            label: "Chọn cha",
            gender: "Male"
        },
        {
            id: "motherId",
            label: "Chọn mẹ",
            gender: "Female"
        },
        {
            id: "spouseId",
            label: "Chọn vợ hoặc chồng",
            gender: null
        }
    ];

    fields.forEach(field => {
        const select = $(field.id);

        if (!select) return;

        const currentValue = select.value;
        const editingId = $("memberId")?.value || "";

        const options = members.filter(member => {
            if (String(member.id) === String(editingId)) {
                return false;
            }

            if (
                field.gender &&
                member.gender !== field.gender
            ) {
                return false;
            }

            return true;
        });

        select.innerHTML = `
            <option value="">${field.label}</option>

            ${options.map(member => `
                <option value="${escapeHTML(member.id)}">
                    ${escapeHTML(member.fullName)}
                </option>
            `).join("")}
        `;

        if (options.some(
            member => String(member.id) === String(currentValue)
        )) {
            select.value = currentValue;
        }
    });
}


/* =====================================================
   9. FAMILY TREE RELATIONSHIPS
   ===================================================== */

function getChildrenOf(memberId) {
    return members.filter(member =>
        String(member.fatherId || "") === String(memberId) ||
        String(member.motherId || "") === String(memberId)
    );
}


function getPartner(member) {
    if (!member) return null;

    const linkedPartner = member.spouseId
        ? getMember(member.spouseId)
        : null;

    if (
        linkedPartner &&
        String(linkedPartner.id) !== String(member.id)
    ) {
        return linkedPartner;
    }

    const reverseLinked = members.find(candidate =>
        String(candidate.id) !== String(member.id) &&
        String(candidate.spouseId || "") === String(member.id)
    );

    if (reverseLinked) return reverseLinked;

    return members.find(candidate => {
        if (String(candidate.id) === String(member.id)) {
            return false;
        }

        return members.some(child =>
            (
                String(child.fatherId || "") === String(member.id) &&
                String(child.motherId || "") === String(candidate.id)
            ) ||
            (
                String(child.motherId || "") === String(member.id) &&
                String(child.fatherId || "") === String(candidate.id)
            )
        );
    }) || null;
}


function getChildrenOfParents(parentA, parentB = null) {
    const ids = [
        parentA?.id,
        parentB?.id
    ].filter(Boolean).map(String);

    if (!ids.length) return [];

    return members.filter(child => {
        const fatherId = String(child.fatherId || "");
        const motherId = String(child.motherId || "");

        if (fatherId && motherId) {
            return ids.includes(fatherId) &&
                ids.includes(motherId);
        }

        const onlyKnownParent = fatherId || motherId;

        return Boolean(
            onlyKnownParent &&
            ids.includes(onlyKnownParent)
        );
    });
}


/* =====================================================
   10. FAMILY TREE RENDERING
   ===================================================== */

function createFamilyUnit(member, partner, visited = new Set()) {
    if (!member || visited.has(String(member.id))) {
        return "";
    }

    const nextVisited = new Set(visited);

    nextVisited.add(String(member.id));

    if (partner) {
        nextVisited.add(String(partner.id));
    }

    const card = person => `
        <div
            class="family-node-card"
            title="Thế hệ ${calculateGeneration(person.id)}"
        >
            ${createAvatar(person, "tree-avatar")}

            <div class="family-node-details">
                <strong>${escapeHTML(person.fullName)}</strong>

                <span>${escapeHTML(person.gender || "—")}</span>

                <small>${escapeHTML(getBirthDisplay(person))}</small>
            </div>

            ${
                isAdmin()
                    ? `
                        <button
                            type="button"
                            class="family-node-edit"
                            data-edit="${escapeHTML(person.id)}"
                            aria-label="Chỉnh sửa ${escapeHTML(person.fullName)}"
                        >✎</button>
                    `
                    : ""
            }
        </div>
    `;

    const children = getChildrenOfParents(
        member,
        partner
    ).filter(child =>
        !nextVisited.has(String(child.id))
    );

    const childMarkup = children.length
        ? `
            <ul class="family-children">
                ${children.map(child => {
                    const childPartner = getPartner(child);

                    const safePartner =
                        childPartner &&
                        !nextVisited.has(String(childPartner.id))
                            ? childPartner
                            : null;

                    return `
                        <li>
                            ${createFamilyUnit(
                                child,
                                safePartner,
                                nextVisited
                            )}
                        </li>
                    `;
                }).join("")}
            </ul>
        `
        : "";

    return `
        <div class="family-unit">

            <div class="family-couple">
                ${card(member)}

                ${
                    partner
                        ? `
                            <div class="family-couple-connector">
                                <span>♥</span>
                            </div>
                            ${card(partner)}
                        `
                        : ""
                }
            </div>

            ${
                children.length
                    ? '<div class="family-down-connector"></div>'
                    : ""
            }

            ${childMarkup}

        </div>
    `;
}


function renderTreeInto(container) {
    if (!container) return;

    if (!members.length) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">🌳</div>
                <h3>Gia phả chưa có thành viên</h3>
                <p>
                    Hãy thêm thành viên đầu tiên và kết nối quan hệ
                    cha mẹ để xây dựng gia phả.
                </p>
            </div>
        `;

        return;
    }

    const roots = [];
    const usedAsRoot = new Set();

    members
        .filter(member =>
            !member.fatherId && !member.motherId
        )
        .forEach(member => {
            if (usedAsRoot.has(String(member.id))) return;

            const partner = getPartner(member);

            if (partner && (partner.fatherId || partner.motherId)) {
                return;
            }

            roots.push({ member, partner });

            usedAsRoot.add(String(member.id));

            if (partner) {
                usedAsRoot.add(String(partner.id));
            }
        });

    const reachable = new Set();

    function markReachable(person) {
        if (!person || reachable.has(String(person.id))) return;

        reachable.add(String(person.id));

        const partner = getPartner(person);

        if (partner) {
            reachable.add(String(partner.id));
        }

        getChildrenOfParents(person, partner).forEach(
            markReachable
        );
    }

    roots.forEach(root => {
        markReachable(root.member);

        if (root.partner) {
            markReachable(root.partner);
        }
    });

    const disconnectedAdded = new Set();

    members
        .filter(member =>
            !reachable.has(String(member.id))
        )
        .forEach(member => {
            if (disconnectedAdded.has(String(member.id))) return;

            const partner = getPartner(member);

            roots.push({ member, partner });

            disconnectedAdded.add(String(member.id));

            if (partner) {
                disconnectedAdded.add(String(partner.id));
            }
        });

    container.innerHTML = `
        <div class="family-tree-canvas">
            <div class="family-tree-roots">
                ${roots.map(root =>
                    createFamilyUnit(root.member, root.partner)
                ).join("")}
            </div>
        </div>
    `;
}


function renderFamilyTree() {
    renderTreeInto($("familyTree"));
    renderTreeInto($("dashboardTree"));
}


/* =====================================================
   11. MEMBER LIST
   ===================================================== */

function renderMemberList(searchText = "") {
    const container = $("memberList");

    if (!container) return;

    const keyword = searchText.trim().toLowerCase();

    const filteredMembers = members.filter(member => {
        const content = [
            member.fullName,
            member.nickname,
            member.hometown,
            member.biography
        ].join(" ").toLowerCase();

        return content.includes(keyword);
    });

    if (!filteredMembers.length) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">👨‍👩‍👧‍👦</div>
                <h3>Không tìm thấy thành viên</h3>
                <p>
                    Hãy thử từ khóa khác hoặc thêm thành viên mới.
                </p>
            </div>
        `;

        return;
    }

    container.innerHTML = filteredMembers.map(member => `
        <div class="member-card">

            <div class="member-card-header">
                ${createAvatar(member)}

                <div class="member-card-info">
                    <h3>${escapeHTML(member.fullName)}</h3>

                    <p>
                        ${escapeHTML(member.nickname || "Chưa có tên gọi")}
                    </p>
                </div>
            </div>

            <div class="member-details">

                <div>
                    <span>Giới tính</span>
                    <strong>${escapeHTML(member.gender || "—")}</strong>
                </div>

                <div>
                    <span>Ngày sinh</span>
                    <strong>${escapeHTML(getBirthDisplay(member))}</strong>
                </div>

                <div>
                    <span>Thế hệ</span>
                    <strong>${calculateGeneration(member.id)}</strong>
                </div>

                <div>
                    <span>Quê quán</span>
                    <strong>${escapeHTML(member.hometown || "—")}</strong>
                </div>

            </div>

            <div class="member-status">
                <span class="status-dot"></span>
                ${member.dateOfDeath ? "Đã mất" : "Còn sống"}
            </div>

            ${
                isAdmin()
                    ? `
                        <div class="member-actions">

                            <button
                                type="button"
                                class="edit-member-button"
                                data-edit="${escapeHTML(member.id)}"
                            >
                                Chỉnh sửa
                            </button>

                            <button
                                type="button"
                                class="delete-member-button"
                                data-delete="${escapeHTML(member.id)}"
                            >
                                Xóa
                            </button>

                        </div>
                    `
                    : ""
            }

        </div>
    `).join("");
}


/* =====================================================
   12. RENDER ALL
   ===================================================== */

function renderAll() {
    renderOverviewTreeSelector();
    renderStatistics();
    renderRelationshipOptions();
    renderFamilyTree();

    renderMemberList(
        $("searchMember")?.value || ""
    );

    updateAdminUI();
    renderPermissionManager();
    renderMemories();
    renderOtherTrees();
    renderAccountMemberOptions();
}


/* =====================================================
   13. NAVIGATION
   ===================================================== */

function showPage(pageName) {
    if (pageName === "settings" && !isAdmin()) {
        alert("Chỉ quản trị viên mới được truy cập mục này.");
        pageName = "overview";
    }
    if ((pageName === "tree" || pageName === "members") && !activeTreeId) {
        alert("Vui lòng chọn gia phả mà bạn được cấp quyền trước.");
        pageName = "other";
    }

    document.querySelectorAll(".page-section").forEach(section => {
        section.classList.add("hidden");
    });

    const selectedSection = $(pageName);

    if (selectedSection) {
        selectedSection.classList.remove("hidden");
    }

    document.querySelectorAll("[data-section]").forEach(link => {
        link.classList.toggle(
            "active",
            link.dataset.section === pageName
        );
    });

    const pageInfo = pageTitles[pageName];

    if (pageInfo) {
        if ($("pageTitle")) {
            $("pageTitle").textContent = pageInfo.title;
        }

        if ($("pageSubtitle")) {
            $("pageSubtitle").textContent = pageInfo.subtitle;
        }
    }

    $("memberFormSection")?.classList.add("hidden");

    window.location.hash = pageName;
}


function setupNavigation() {
    const overviewTreeSelect = $("overviewTreeSelect");
    overviewTreeSelect?.addEventListener("change", async () => {
        const treeId = overviewTreeSelect.value;
        if (!treeId || !canViewTree(treeId)) return;
        try {
            await loadMembersForTree(treeId);
            // Dashboard luôn hiển thị dữ liệu của đúng một gia phả đang chọn.
            if (window.location.hash !== "#overview") showPage("overview");
        } catch (error) {
            console.error("Không thể chuyển gia phả trên Tổng Quan:", error);
            alert("Không thể tải dữ liệu gia phả được chọn. Vui lòng kiểm tra quyền truy cập.");
            renderOverviewTreeSelector();
        }
    });

    document.querySelectorAll("[data-section]").forEach(link => {
        link.addEventListener("click", event => {
            event.preventDefault();
            showPage(link.dataset.section);
        });
    });

    const initialPage = window.location.hash.replace("#", "");

    showPage(
        pageTitles[initialPage]
            ? initialPage
            : "overview"
    );
}


/* =====================================================
   14. MEMBER FORM
   ===================================================== */

function openMemberForm(memberId = null) {
    if (memberId && !isAdmin()) {
        alert("Bạn chỉ được thêm thành viên mới, không được chỉnh sửa hồ sơ.");
        return;
    }
    if (!activeTreeId || !canAddToTree(activeTreeId)) {
        alert("Bạn chưa được cấp quyền thêm thành viên trong gia phả đang chọn.");
        return;
    }

    showPage("members");

    const formSection = $("memberFormSection");
    const form = $("memberForm");

    if (!formSection || !form) return;

    form.reset();

    currentPhoto = "";

    if ($("memberId")) {
        $("memberId").value = "";
    }

    if ($("photoPreview")) {
        $("photoPreview").removeAttribute("src");
        $("photoPreview").classList.add("hidden");
    }

    if (memberId !== null) {
        const member = getMember(memberId);

        if (!member) return;

        if ($("formTitle")) {
            $("formTitle").textContent = "Chỉnh sửa thành viên";
        }

        $("memberId").value = member.id;
        $("fullName").value = member.fullName || "";
        $("nickname").value = member.nickname || "";
        $("gender").value = member.gender || "";

        $("birthPeriod").value =
            member.birthPeriod ||
            birthPeriodFromDate(member.dateOfBirth) ||
            "";

        $("dateOfBirth").value = member.dateOfBirth || "";
        $("dateOfDeath").value = member.dateOfDeath || "";
        $("hometown").value = member.hometown || "";
        $("biography").value = member.biography || "";

        currentPhoto = member.photo || "";

        if ($("photoPreview") && currentPhoto) {
            $("photoPreview").src = currentPhoto;
            $("photoPreview").classList.remove("hidden");
        }

    } else if ($("formTitle")) {
        $("formTitle").textContent = "Thêm thành viên";
    }

    renderRelationshipOptions();

    if (memberId !== null) {
        const member = getMember(memberId);

        $("fatherId").value = member.fatherId || "";
        $("motherId").value = member.motherId || "";
        $("spouseId").value = member.spouseId || "";
    }

    formSection.classList.remove("hidden");

    formSection.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}


function closeMemberForm() {
    $("memberFormSection")?.classList.add("hidden");
}


/* =====================================================
   15. ADD OR UPDATE MEMBER
   ===================================================== */

async function handleMemberSubmit(event) {
    event.preventDefault();

    if (!activeTreeId || !canAddToTree(activeTreeId)) {
        alert("Bạn chưa được cấp quyền thêm thành viên trong gia phả đang chọn.");
        return;
    }
    if ($("memberId")?.value && !isAdmin()) {
        alert("Thành viên chỉ được thêm hồ sơ mới.");
        return;
    }

    const birthDate = $("dateOfBirth")?.value || "";
    const deathDate = $("dateOfDeath")?.value || "";

    if (
        birthDate &&
        deathDate &&
        deathDate < birthDate
    ) {
        alert("Ngày mất không thể trước ngày sinh.");
        $("dateOfDeath")?.focus();
        return;
    }

    const fullName = $("fullName")?.value.trim();

    if (!fullName) {
        alert("Vui lòng nhập họ và tên.");
        return;
    }

    const memberId = $("memberId")?.value;
    const existingMember = memberId
        ? getMember(memberId)
        : null;

    const newMember = {
        id: memberId || generateId("member"),
        fullName,
        nickname: $("nickname")?.value.trim() || "",
        gender: $("gender")?.value || "",
        dateOfBirth: birthDate,

        birthPeriod:
            $("birthPeriod")?.value ||
            birthPeriodFromDate(birthDate) ||
            "",

        dateOfDeath: deathDate,
        hometown: $("hometown")?.value.trim() || "",

        fatherId: $("fatherId")?.value || "",
        motherId: $("motherId")?.value || "",
        spouseId: $("spouseId")?.value || "",

        biography: $("biography")?.value.trim() || "",
        photo: currentPhoto,
        treeId: existingMember?.treeId || activeTreeId,
        createdByUid: existingMember?.createdByUid || auth.currentUser?.uid || "",

        createdAt:
            existingMember?.createdAt ||
            new Date().toISOString(),

        updatedAt: new Date().toISOString()
    };

    if (
        newMember.fatherId === newMember.id ||
        newMember.motherId === newMember.id
    ) {
        alert("Một thành viên không thể là cha hoặc mẹ của chính mình.");
        return;
    }

    if (
        newMember.fatherId &&
        newMember.fatherId === newMember.motherId
    ) {
        alert("Không thể chọn cùng một người làm cả cha và mẹ.");
        return;
    }

    const submitButton = event.submitter;

    if (submitButton) submitButton.disabled = true;

    try {
        await saveDocument("members", newMember);

        if (existingMember) {
            members = members.map(member =>
                String(member.id) === String(memberId)
                    ? newMember
                    : member
            );
            allFamilyMembers = allFamilyMembers.map(member =>
                String(member.id) === String(memberId) ? newMember : member
            );
        } else {
            members.push(newMember);
            allFamilyMembers.push(newMember);
        }

        closeMemberForm();
        renderAll();

        alert(
            existingMember
                ? "Đã cập nhật thành viên lên hệ thống."
                : "Đã thêm thành viên lên hệ thống."
        );

    } catch (error) {
        console.error("Lỗi lưu thành viên:", error);

        alert(
            "Không thể lưu thành viên lên Firestore.\n\n" +
            (error.message || "Vui lòng kiểm tra kết nối và quyền Admin.")
        );

    } finally {
        if (submitButton) submitButton.disabled = false;
    }
}


/* =====================================================
   16. DELETE MEMBER
   ===================================================== */

async function deleteMember(memberId) {
    if (!isAdmin()) {
        alert("Chỉ quản trị viên mới được xóa thành viên.");
        return;
    }

    const member = getMember(memberId);

    if (!member) return;

    if (!confirm(`Bạn có chắc chắn muốn xóa ${member.fullName}?`)) {
        return;
    }

    try {
        // Lưu lại những thành viên có liên kết cần cập nhật.
        const affectedMembers = members
            .filter(item =>
                String(item.id) !== String(memberId) &&
                (
                    String(item.fatherId || "") === String(memberId) ||
                    String(item.motherId || "") === String(memberId) ||
                    String(item.spouseId || "") === String(memberId)
                )
            )
            .map(item => ({
                ...item,
                fatherId:
                    String(item.fatherId || "") === String(memberId)
                        ? ""
                        : item.fatherId || "",
                motherId:
                    String(item.motherId || "") === String(memberId)
                        ? ""
                        : item.motherId || "",
                spouseId:
                    String(item.spouseId || "") === String(memberId)
                        ? ""
                        : item.spouseId || "",
                updatedAt: new Date().toISOString()
            }));

        // Cập nhật liên kết trước, sau đó xóa thành viên.
        for (const item of affectedMembers) {
            await saveDocument("members", item);
        }

        await deleteDocument("members", memberId);

        members = members
            .filter(item => String(item.id) !== String(memberId))
            .map(item =>
                affectedMembers.find(
                    changed => String(changed.id) === String(item.id)
                ) || item
            );
        allFamilyMembers = allFamilyMembers
            .filter(item => String(item.id) !== String(memberId))
            .map(item => affectedMembers.find(changed => String(changed.id) === String(item.id)) || item);

        renderAll();

        alert("Đã xóa thành viên.");

    } catch (error) {
        console.error("Lỗi xóa thành viên:", error);

        alert(
            "Không thể xóa thành viên trên Firestore.\n" +
            (error.message || "")
        );

        await loadFirestoreData();
        renderAll();
    }
}


/* =====================================================
   17. PHOTO UPLOAD
   ===================================================== */

function handlePhotoUpload(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
        alert("Vui lòng chọn một tệp hình ảnh.");
        event.target.value = "";
        return;
    }

    if (file.size > 2 * 1024 * 1024) {
        alert("Dung lượng ảnh phải nhỏ hơn 2 MB.");
        event.target.value = "";
        return;
    }

    const reader = new FileReader();

    reader.onload = eventResult => {
        currentPhoto = eventResult.target.result;

        if ($("photoPreview")) {
            $("photoPreview").src = currentPhoto;
            $("photoPreview").classList.remove("hidden");
        }
    };

    reader.onerror = () => {
        alert("Không thể đọc tệp hình ảnh.");
    };

    reader.readAsDataURL(file);
}


/* =====================================================
   18. SEARCH
   ===================================================== */

function setupSearch() {
    const memberSearch = $("searchMember");
    const globalSearch = $("globalSearch");

    if (memberSearch) {
        memberSearch.addEventListener("input", function () {
            renderMemberList(this.value);

            if (globalSearch) {
                globalSearch.value = this.value;
            }
        });
    }

    if (globalSearch) {
        globalSearch.addEventListener("input", function () {
            showPage("members");

            if (memberSearch) {
                memberSearch.value = this.value;
            }

            renderMemberList(this.value);
        });
    }
}


/* =====================================================
   19. MEMORY STORAGE
   ===================================================== */

function getMemories() {
    return memories;
}


async function saveMemories(items) {
    if (!isAdmin()) {
        alert("Chỉ quản trị viên mới được lưu kỷ niệm.");
        return false;
    }

    try {
        for (const item of items) {
            await saveDocument("memories", item);
        }

        memories = items;

        return true;

    } catch (error) {
        console.error("Không thể lưu kỷ niệm:", error);

        alert(
            "Không thể lưu kỷ niệm lên Firestore.\n" +
            (error.message || "")
        );

        return false;
    }
}


/* =====================================================
   20. ADMIN INTERFACE
   ===================================================== */

function updateAdminUI() {
    const admin = isAdmin();

    if ($("addMemberButton")) {
        $("addMemberButton").hidden = !canAddToTree(activeTreeId);
    }

    const settingsLink = document.querySelector(
        '[data-section="settings"]'
    );

    if (settingsLink) {
        settingsLink.hidden = !admin;
    }

    const otherLink = document.querySelector(
        '[data-section="other"]'
    );

    if (otherLink) {
        otherLink.hidden = false;
    }
    if ($("treeAdminTag")) {
        $("treeAdminTag").hidden = !admin;
    }

    if ($("permissionPanel")) {
        $("permissionPanel").hidden = !admin;
    }

    if ($("memberAccountPanel")) {
        $("memberAccountPanel").hidden = !admin;
    }

    if ($("adminUsernamePanel")) {
        $("adminUsernamePanel").hidden = !admin;
    }

    if ($("backupImportPanel")) {
        $("backupImportPanel").hidden = !admin;
    }

    const name = document.querySelector(".admin-details strong");
    const role = document.querySelector(".admin-details span");

    if (name) {
        name.textContent = admin
            ? "Quản trị viên"
            : (
                getMember(currentMemberId())?.fullName ||
                "Thành viên"
            );
    }

    if (role) {
        role.textContent = admin
            ? "Quản trị viên"
            : "Thành viên";
    }

    const hint = $("memoryPermissionHint");

    if (hint) {
        hint.textContent = admin
            ? "Quản trị viên có thể thêm hình ảnh và sự kiện."
            : (
                canUploadPhotos()
                    ? "Bạn được phép thêm ảnh gia đình."
                    : "Bạn chưa được cấp quyền thêm ảnh. Vui lòng liên hệ quản trị viên."
            );
    }

    const type = $("memoryType");
    const save = $("saveMemoryButton");

    if (type && !admin) {
        const eventOption = type.querySelector(
            'option[value="event"]'
        );

        if (eventOption) {
            eventOption.disabled = true;
        }

        type.value = "photo";
    }

    if (save) {
        save.disabled = !admin && !canUploadPhotos();
    }

    const form = $("memoryForm");

    if (form) {
        form.classList.toggle(
            "permission-locked",
            !admin && !canUploadPhotos()
        );
    }
}


/* =====================================================
   21. PERMISSION MANAGER
   ===================================================== */

function renderPermissionManager() {
    const container = $("permissionManager");

    if (!container || !isAdmin()) return;

    const permissions = getPermissionMap();

    if (!members.length) {
        container.innerHTML = `
            <p class="muted-note">
                Hãy thêm thành viên trước khi phân quyền.
            </p>
        `;

        return;
    }

    container.innerHTML = `
        <div class="permission-table-wrap">

            <table class="permission-table">

                <thead>
                    <tr>
                        <th>Thành viên</th>
                        <th>Vai trò hiển thị</th>
                        <th>Được thêm ảnh</th>
                    </tr>
                </thead>

                <tbody>
                    ${members.map(member => {
                        const permission =
                            permissions[String(member.id)] || {};

                        return `
                            <tr>

                                <td>
                                    ${escapeHTML(member.fullName || "Chưa đặt tên")}
                                </td>

                                <td>
                                    <select
                                        data-role-member="${escapeHTML(member.id)}"
                                    >
                                        <option
                                            value="member"
                                            ${permission.role !== "admin" ? "selected" : ""}
                                        >
                                            Thành viên
                                        </option>

                                        <option
                                            value="admin"
                                            ${permission.role === "admin" ? "selected" : ""}
                                        >
                                            Quản trị viên
                                        </option>
                                    </select>
                                </td>

                                <td>
                                    <input
                                        type="checkbox"
                                        data-photo-member="${escapeHTML(member.id)}"
                                        ${permission.canUploadPhotos ? "checked" : ""}
                                        aria-label="Cho phép thêm ảnh"
                                    >
                                </td>

                            </tr>
                        `;
                    }).join("")}
                </tbody>

            </table>

        </div>
    `;

    container.querySelectorAll("[data-role-member]").forEach(select => {
        select.addEventListener("change", () => {
            const map = getPermissionMap();
            const id = select.dataset.roleMember;

            map[id] = {
                ...(map[id] || {}),
                role: select.value,
                canUploadPhotos: Boolean(
                    map[id]?.canUploadPhotos
                )
            };

            savePermissionMap(map);

            alert(
                "Đã lưu vai trò hiển thị. Quyền Admin thực tế vẫn do Firebase quản lý."
            );
        });
    });

    container.querySelectorAll("[data-photo-member]").forEach(input => {
        input.addEventListener("change", () => {
            const map = getPermissionMap();
            const id = input.dataset.photoMember;

            map[id] = {
                ...(map[id] || {}),
                role: map[id]?.role || "member",
                canUploadPhotos: input.checked
            };

            savePermissionMap(map);
        });
    });
}


/* =====================================================
   22. RENDER FAMILY MEMORIES
   ===================================================== */

function renderMemories() {
    const container = $("memoryList");

    if (!container) return;

    const items = [...getMemories()].sort(
        (a, b) => {
            const dateA = typeof a.createdAt === "number"
                ? a.createdAt
                : new Date(a.createdAt || 0).getTime();

            const dateB = typeof b.createdAt === "number"
                ? b.createdAt
                : new Date(b.createdAt || 0).getTime();

            return dateB - dateA;
        }
    );

    if (!items.length) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">📷</div>
                <h3>Chưa có kỷ niệm</h3>
                <p>
                    Hãy thêm hình ảnh hoặc sự kiện đầu tiên.
                </p>
            </div>
        `;

        return;
    }

    container.innerHTML = items.map(item => `
        <article class="memory-card">

            ${
                item.photo
                    ? `
                        <img
                            src="${escapeHTML(item.photo)}"
                            alt="${escapeHTML(item.title)}"
                        >
                    `
                    : `
                        <div class="memory-event-icon">♡</div>
                    `
            }

            <div class="memory-card-body">

                <span>
                    ${
                        item.type === "event"
                            ? "Sự kiện gia đình"
                            : "Ảnh kỷ niệm"
                    }
                </span>

                <h3>${escapeHTML(item.title)}</h3>

                <small>${escapeHTML(item.date || "")}</small>

                <p>${escapeHTML(item.description || "")}</p>

            </div>

        </article>
    `).join("");
}


/* =====================================================
   23. TREE CONTROLS
   ===================================================== */

function setupTreeControls() {
    const tree = $("familyTree");
    const label = $("treeZoomLabel");

    if (!tree) return;

    let zoom = 100;

    const apply = () => {
        const canvas = tree.querySelector(".family-tree-canvas");

        if (canvas) {
            canvas.style.zoom = String(zoom / 100);
        }

        if (label) {
            label.textContent = `${zoom}%`;
        }
    };

    $("treeZoomIn")?.addEventListener("click", () => {
        zoom = Math.min(160, zoom + 10);
        apply();
    });

    $("treeZoomOut")?.addEventListener("click", () => {
        zoom = Math.max(50, zoom - 10);
        apply();
    });

    $("treeFullscreen")?.addEventListener("click", async () => {
        const panel = $("treePanel");

        if (!panel) return;

        try {
            if (!document.fullscreenElement) {
                await panel.requestFullscreen();
            } else {
                await document.exitFullscreen();
            }
        } catch (error) {
            console.error("Lỗi toàn màn hình:", error);
            alert("Trình duyệt không hỗ trợ chế độ toàn màn hình.");
        }
    });

    document.addEventListener("fullscreenchange", () => {
        $("treePanel")?.classList.toggle(
            "tree-is-fullscreen",
            Boolean(document.fullscreenElement)
        );
    });

    const observer = new MutationObserver(apply);

    observer.observe(tree, {
        childList: true,
        subtree: true
    });
}


/* =====================================================
   24. MEMORY FORM
   ===================================================== */

function setupMemoryForm() {
    const form = $("memoryForm");

    if (!form) return;

    $("memoryType")?.addEventListener("change", () => {
        const isPhoto = $("memoryType").value === "photo";

        if ($("memoryPhotoGroup")) {
            $("memoryPhotoGroup").hidden = !isPhoto;
        }
    });

    form.addEventListener("submit", async event => {
        event.preventDefault();

        if (!isAdmin()) {
            alert("Chỉ quản trị viên mới được thêm kỷ niệm.");
            return;
        }

        const type = $("memoryType")?.value || "photo";

        const title = $("memoryTitle")?.value.trim() || "";

        if (!title) {
            alert("Vui lòng nhập tiêu đề kỷ niệm.");
            return;
        }

        const file = $("memoryPhoto")?.files?.[0];

        if (
            type === "photo" &&
            file &&
            file.size > 2 * 1024 * 1024
        ) {
            alert("Ảnh phải nhỏ hơn 2 MB.");
            return;
        }

        let photo = "";

        if (type === "photo" && file) {
            photo = await new Promise((resolve, reject) => {
                const reader = new FileReader();

                reader.onload = result => resolve(result.target.result);
                reader.onerror = reject;

                reader.readAsDataURL(file);
            }).catch(error => {
                console.error("Không thể đọc ảnh:", error);
                return "";
            });

            if (!photo) {
                alert("Không thể tải ảnh. Vui lòng thử lại.");
                return;
            }
        }

        const item = {
            id: generateId("memory"),
            type,
            title,
            date: $("memoryDate")?.value || "",
            description: $("memoryDescription")?.value.trim() || "",
            photo,
            createdAt: Date.now(),
            createdBy: currentUser?.uid || "admin"
        };

        const button = $("saveMemoryButton");

        if (button) button.disabled = true;

        try {
            await saveDocument("memories", item);

            memories.push(item);

            form.reset();

            if ($("memoryPhotoGroup")) {
                $("memoryPhotoGroup").hidden = false;
            }

            renderMemories();

            alert("Đã lưu kỷ niệm gia đình lên Firestore.");

        } catch (error) {
            console.error("Lỗi lưu kỷ niệm:", error);

            alert(
                "Không thể lưu kỷ niệm.\n" +
                (error.message || "")
            );

        } finally {
            if (button) button.disabled = false;
        }
    });
}


/* =====================================================
   25. OTHER FAMILY TREES
   ===================================================== */

function renderOtherTrees() {
    const container = $("otherTreeList");
    const permissionContainer = $("treePermissionManager");
    if (!container) return;

    const allowedIds = getAllowedTreeIds();
    const trees = DEFAULT_FAMILY_TREES.map(def => {
        const stored = familyTrees.find(item => item.id === def.id) || {};
        return { ...def, ...stored };
    });

    container.innerHTML = trees.map(tree => {
        const allowed = canViewTree(tree.id);
        const selected = activeTreeId === tree.id;
        return `
            <article class="other-tree-card">
                <div class="other-tree-card-heading">
                    <div><h3>${escapeHTML(tree.name)}</h3><p>${escapeHTML(tree.description || "")}</p></div>
                    <button type="button" class="primary-button" data-open-family-tree="${tree.id}" ${allowed ? "" : "disabled"}>${allowed ? (selected ? "Đang chọn" : "Mở gia phả") : "Chưa được cấp quyền"}</button>
                </div>
            </article>`;
    }).join("");

    if (permissionContainer) {
        if (!isAdmin()) {
            permissionContainer.innerHTML = "";
        } else if (!roleAccounts.length) {
            permissionContainer.innerHTML = '<p class="muted-note">Chưa có tài khoản thành viên để phân quyền.</p>';
        } else {
            permissionContainer.innerHTML = `
                <h3>Phân quyền tài khoản thành viên</h3>
                <p>Chọn quyền riêng cho từng tài khoản trong từng gia phả.</p>
                ${roleAccounts.filter(account => account.role === "member").map(account => {
                    const view = Array.isArray(account.viewTreeIds) ? account.viewTreeIds : [];
                    const add = Array.isArray(account.addTreeIds) ? account.addTreeIds : [];
                    const linked = allFamilyMembers.find(m => String(m.id) === String(account.memberId));
                    const memberLabel = linked?.fullName || account.username || account.memberId || "Thành viên";
                    return `<div class="tree-account-permission"><strong>${escapeHTML(memberLabel)} <small>(${escapeHTML(account.username || "")})</small></strong>
                        ${trees.map(tree => `<div class="tree-permission-row"><span>${escapeHTML(tree.name)}</span>
                            <label><input type="checkbox" data-role-uid="${escapeHTML(account.id)}" data-tree-permission="view" data-tree-id="${tree.id}" ${view.includes(tree.id) ? "checked" : ""}> Được xem</label>
                            <label><input type="checkbox" data-role-uid="${escapeHTML(account.id)}" data-tree-permission="add" data-tree-id="${tree.id}" ${add.includes(tree.id) ? "checked" : ""}> Được thêm</label>
                        </div>`).join("")}
                    </div>`;
                }).join("")}`;
        }
    }
}

function setupOtherTrees() {
    const container = $("otherTreeList");
    if (container) {
        container.addEventListener("click", async event => {
            const button = event.target.closest("[data-open-family-tree]");
            if (!button) return;
            const treeId = button.dataset.openFamilyTree;
            if (!canViewTree(treeId)) return;
            try {
                await loadMembersForTree(treeId);
                showPage("tree");
            } catch (error) {
                console.error("Lỗi tải gia phả:", error);
                alert("Không thể tải dữ liệu gia phả. Hãy kiểm tra quyền Firestore.");
            }
        });
    }

    const permissions = $("treePermissionManager");
    if (permissions) permissions.addEventListener("change", async event => {
        const input = event.target.closest("[data-role-uid][data-tree-permission][data-tree-id]");
        if (!input || !isAdmin()) return;
        const uid = input.dataset.roleUid;
        const kind = input.dataset.treePermission;
        const treeId = input.dataset.treeId;
        const account = roleAccounts.find(item => item.id === uid);
        if (!account) return;
        const key = kind === "view" ? "viewTreeIds" : "addTreeIds";
        const values = new Set(Array.isArray(account[key]) ? account[key] : []);
        if (input.checked) values.add(treeId); else values.delete(treeId);
        // Quyền thêm luôn bao hàm quyền xem để thành viên có thể kiểm tra danh sách.
        if (kind === "add" && input.checked) {
            const views = new Set(Array.isArray(account.viewTreeIds) ? account.viewTreeIds : []);
            views.add(treeId);
            account.viewTreeIds = [...views];
        }
        account[key] = [...values];
        if (kind === "view" && !input.checked) {
            account.addTreeIds = (account.addTreeIds || []).filter(id => id !== treeId);
        }
        try {
            await setDoc(doc(db, "roles", uid), {
                viewTreeIds: account.viewTreeIds || [],
                addTreeIds: account.addTreeIds || []
            }, { merge: true });
            renderOtherTrees();
        } catch (error) {
            console.error("Lỗi lưu phân quyền gia phả:", error);
            alert("Không thể lưu quyền. Hãy cập nhật Firestore Rules trước.");
            input.checked = !input.checked;
        }
    });
}

/* =====================================================
   26. BACKUP IMPORT
   ===================================================== */

function setBackupStatus(message, isError = false) {
    const status = $("backupImportStatus");

    if (!status) return;

    status.textContent = message;
    status.style.color = isError ? "#dc2626" : "#15803d";
}


function validateBackup(data) {
    if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw new Error("Tệp sao lưu không đúng định dạng JSON.");
    }

    const requiredKeys = [
        "members",
        "memories",
        "otherTrees"
    ];

    for (const key of requiredKeys) {
        if (!Array.isArray(data[key])) {
            throw new Error(
                `Tệp sao lưu thiếu danh sách "${key}" hoặc danh sách không hợp lệ.`
            );
        }
    }

    const collections = [
        ["members", data.members],
        ["memories", data.memories],
        ["otherTrees", data.otherTrees]
    ];

    for (const [name, items] of collections) {
        const ids = new Set();

        for (const item of items) {
            if (
                !item ||
                typeof item !== "object" ||
                !item.id
            ) {
                throw new Error(
                    `Có dữ liệu không có mã ID trong nhóm "${name}".`
                );
            }

            const id = String(item.id);

            if (id.includes("/") || id.includes(".")) {
                throw new Error(
                    `ID "${id}" trong nhóm "${name}" không hợp lệ.`
                );
            }

            if (ids.has(id)) {
                throw new Error(
                    `ID "${id}" bị trùng trong nhóm "${name}".`
                );
            }

            ids.add(id);
        }
    }

    return true;
}


function setupBackupImport() {
    const fileInput = $("backupFile");
    const previewButton = $("previewBackupButton");

    if (!fileInput || !previewButton) return;

    previewButton.addEventListener("click", async () => {
        if (!isAdmin()) {
            alert("Chỉ quản trị viên mới được nhập bản sao lưu.");
            return;
        }

        const file = fileInput.files?.[0];

        if (!file) {
            setBackupStatus("Vui lòng chọn tệp JSON.", true);
            return;
        }

        if (!file.name.toLowerCase().endsWith(".json")) {
            setBackupStatus("Tệp được chọn không phải JSON.", true);
            return;
        }

        try {
            const content = await file.text();
            const parsed = JSON.parse(content);

            validateBackup(parsed);

            backupData = parsed;

            const preview = $("backupPreview");

            if (preview) {
                preview.innerHTML = `
                    <div class="backup-preview-result">
                        <h4>Kiểm tra bản sao lưu thành công</h4>

                        <p>
                            Thành viên:
                            <strong>${parsed.members.length}</strong>
                        </p>

                        <p>
                            Kỷ niệm:
                            <strong>${parsed.memories.length}</strong>
                        </p>

                        <p>
                            Gia phả khác:
                            <strong>${parsed.otherTrees.length}</strong>
                        </p>

                        <p>
                            Dữ liệu hiện có trên Firestore sẽ không bị ghi đè.
                        </p>

                        <button
                            type="button"
                            class="primary-button"
                            id="confirmBackupImport"
                        >
                            Xác nhận nhập dữ liệu
                        </button>
                    </div>
                `;

                $("confirmBackupImport")?.addEventListener(
                    "click",
                    importBackupData
                );
            }

            setBackupStatus(
                "Tệp hợp lệ. Hãy kiểm tra số lượng trước khi nhập."
            );

        } catch (error) {
            console.error("Lỗi kiểm tra bản sao lưu:", error);

            backupData = null;

            if ($("backupPreview")) {
                $("backupPreview").innerHTML = "";
            }

            setBackupStatus(
                error.message || "Không thể đọc tệp sao lưu.",
                true
            );
        }
    });
}


async function importBackupData() {
    if (!isAdmin()) {
        alert("Chỉ quản trị viên mới được nhập dữ liệu.");
        return;
    }

    if (!backupData) {
        setBackupStatus("Chưa có dữ liệu hợp lệ để nhập.", true);
        return;
    }

    const confirmed = confirm(
        "Bạn xác nhận nhập bản sao lưu lên Firestore?\n\n" +
        "Dữ liệu đã tồn tại sẽ được giữ nguyên, không bị ghi đè."
    );

    if (!confirmed) return;

    const button = $("confirmBackupImport");

    if (button) button.disabled = true;

    const groups = [
        {
            name: "members",
            items: backupData.members
        },
        {
            name: "memories",
            items: backupData.memories
        },
        {
            name: "otherTrees",
            items: backupData.otherTrees
        }
    ];

    const result = {
        imported: 0,
        skipped: 0,
        failed: 0
    };

    setBackupStatus("Đang nhập dữ liệu. Vui lòng không đóng trang.");

    try {
        for (const group of groups) {
            for (const item of group.items) {
                try {
                    const reference = doc(
                        db,
                        group.name,
                        String(item.id)
                    );

                    const existing = await getDoc(reference);

                    if (existing.exists()) {
                        result.skipped++;
                        continue;
                    }

                    const data = { ...item };
                    delete data.id;

                    await setDoc(reference, data);

                    result.imported++;

                } catch (error) {
                    console.error(
                        `Lỗi nhập dữ liệu ${group.name}:`,
                        item.id,
                        error
                    );

                    result.failed++;
                }
            }
        }

        await loadFirestoreData();

        renderAll();

        backupData = null;

        if ($("backupFile")) {
            $("backupFile").value = "";
        }

        if ($("backupPreview")) {
            $("backupPreview").innerHTML = "";
        }

        setBackupStatus(
            `Hoàn tất nhập dữ liệu. Thành công: ${result.imported}; ` +
            `bỏ qua vì đã tồn tại: ${result.skipped}; ` +
            `lỗi: ${result.failed}.`
        );

        alert(
            "Đã hoàn tất quá trình nhập dữ liệu.\n\n" +
            `Nhập thành công: ${result.imported}\n` +
            `Đã tồn tại, không ghi đè: ${result.skipped}\n` +
            `Lỗi: ${result.failed}`
        );

    } catch (error) {
        console.error("Lỗi nhập bản sao lưu:", error);

        setBackupStatus(
            "Không thể hoàn tất nhập dữ liệu: " + error.message,
            true
        );

    } finally {
        if (button) button.disabled = false;
    }
}


/* =====================================================
   27. BUTTON EVENTS
   ===================================================== */

function renderAccountMemberOptions() {
    const select = $("accountMemberId");
    if (!select) return;

    const previousValue = select.value;
    const accountMembers = isAdmin() ? allFamilyMembers : members;
    select.innerHTML = `
        <option value="">-- Chọn thành viên --</option>
        ${accountMembers.map(member => `
            <option value="${escapeHTML(String(member.id))}">
                ${escapeHTML(member.fullName || "Chưa đặt tên")}
            </option>
        `).join("")}
    `;

    if (previousValue && accountMembers.some(member => String(member.id) === previousValue)) {
        select.value = previousValue;
    }
}


function usernameToSyntheticEmail(username) {
    const normalized = String(username || "").trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,30}$/.test(normalized)) {
        throw new Error("Tên đăng nhập phải có 3–30 ký tự: chữ cái không dấu, số, dấu chấm, gạch dưới hoặc gạch ngang.");
    }
    return `${normalized}@login.kenny.invalid`;
}


async function handleCreateMemberAccount(event) {
    event.preventDefault();

    if (!isAdmin()) {
        alert("Chỉ quản trị viên mới được tạo tài khoản.");
        return;
    }

    const username = $("accountUsername")?.value.trim().toLowerCase() || "";
    const password = $("accountPassword")?.value || "";
    const memberId = $("accountMemberId")?.value || "";
    const status = $("accountCreateStatus");
    const submitButton = $("createMemberAccountButton");

    if (!memberId) {
        if (status) status.textContent = "Vui lòng chọn thành viên cần liên kết.";
        return;
    }
    if (password.length < 6) {
        if (status) status.textContent = "Mật khẩu phải có ít nhất 6 ký tự.";
        return;
    }

    const linkedMember = allFamilyMembers.find(member => String(member.id) === String(memberId)) || getMember(memberId);
    if (!linkedMember) {
        if (status) status.textContent = "Không tìm thấy hồ sơ thành viên đã chọn.";
        return;
    }

    let syntheticEmail;
    try {
        syntheticEmail = usernameToSyntheticEmail(username);
    } catch (error) {
        if (status) status.textContent = error.message;
        return;
    }

    if (status) status.textContent = "Đang tạo tài khoản...";
    if (submitButton) submitButton.disabled = true;
    let createdUser = null;

    try {
        const credential = await createUserWithEmailAndPassword(
            accountCreatorAuth, syntheticEmail, password
        );
        createdUser = credential.user;

        await setDoc(doc(db, "roles", createdUser.uid), {
            role: "member",
            memberId: String(memberId),
            username,
            createdAt: new Date().toISOString()
        });

        await signOut(accountCreatorAuth);
        if (status) status.textContent = `Đã tạo tài khoản cho ${linkedMember.fullName || "thành viên"}. Tên đăng nhập: ${username}`;
        $("memberAccountForm")?.reset();
        renderAccountMemberOptions();
    } catch (error) {
        console.error("Create member account error:", error);
        if (createdUser) {
            try { await deleteDoc(doc(db, "roles", createdUser.uid)); } catch (cleanupError) { console.error(cleanupError); }
            try { await deleteUser(createdUser); } catch (cleanupError) { console.error(cleanupError); }
        }
        try { await signOut(accountCreatorAuth); } catch (signOutError) { console.error(signOutError); }
        const messages = {
            "auth/email-already-in-use": "Tên đăng nhập này đã được sử dụng. Hãy chọn tên khác.",
            "auth/weak-password": "Mật khẩu quá yếu. Hãy dùng ít nhất 6 ký tự.",
            "auth/operation-not-allowed": "Firebase Authentication chưa bật phương thức Email/Password.",
            "permission-denied": "Firestore không cho phép tạo hồ sơ trong collection roles. Cần kiểm tra Security Rules."
        };
        if (status) status.textContent = messages[error.code] || error.message || "Không thể tạo tài khoản. Vui lòng thử lại.";
    } finally {
        if (submitButton) submitButton.disabled = false;
    }
}


async function handleAdminUsernameUpdate(event) {
    event.preventDefault();
    const status = $("adminUsernameStatus");
    const button = $("saveAdminUsernameButton");
    const username = $("adminUsername")?.value.trim().toLowerCase() || "";
    const password = $("adminCurrentPassword")?.value || "";
    const user = auth.currentUser;

    if (!isAdmin() || !user || !user.email) {
        if (status) status.textContent = "Không tìm thấy phiên Admin hợp lệ. Hãy đăng nhập lại bằng tài khoản Admin hiện tại.";
        return;
    }

    let newSyntheticEmail;
    try {
        newSyntheticEmail = usernameToSyntheticEmail(username);
    } catch (error) {
        if (status) status.textContent = error.message;
        return;
    }

    if (!password) {
        if (status) status.textContent = "Vui lòng nhập mật khẩu hiện tại.";
        return;
    }
    if (button) button.disabled = true;
    if (status) status.textContent = "Đang xác minh và cập nhật...";

    try {
        const credential = EmailAuthProvider.credential(user.email, password);
        await reauthenticateWithCredential(user, credential);
        await updateEmail(user, newSyntheticEmail);
        await setDoc(doc(db, "roles", user.uid), {
            role: "admin",
            username
        }, { merge: true });
        if (status) status.textContent = `Đã chuyển tài khoản Admin sang tên đăng nhập: ${username}. UID và dữ liệu được giữ nguyên.`;
        $("adminCurrentPassword").value = "";
        $("adminUsernameForm")?.reset();
    } catch (error) {
        console.error("Admin username update error:", error);
        const messages = {
            "auth/wrong-password": "Mật khẩu hiện tại không chính xác.",
            "auth/invalid-credential": "Mật khẩu hiện tại không chính xác hoặc phiên đăng nhập cần làm mới.",
            "auth/email-already-in-use": "Tên đăng nhập này đã được sử dụng. Hãy chọn tên khác.",
            "permission-denied": "Firestore không cho phép cập nhật roles. Cần kiểm tra Security Rules."
        };
        if (status) status.textContent = messages[error.code] || error.message || "Không thể cập nhật tên đăng nhập.";
    } finally {
        if (button) button.disabled = false;
    }
}

function closeProfileDropdown() {
    const dropdown = $("profileDropdown");
    const trigger = $("profileMenuButton");
    if (dropdown) dropdown.hidden = true;
    trigger?.setAttribute("aria-expanded", "false");
}

function renderTopbarProfile(roleData = {}) {
    const nameElement = $("topbarProfileName");
    const roleElement = $("topbarProfileRole");
    const avatarElement = $("topbarAvatar");
    const admin = isAdmin();
    // allFamilyMembers bao gồm các thành viên đã tải từ gia phả được cấp quyền;
    // dùng danh sách này để tìm đúng hồ sơ liên kết với tài khoản đang đăng nhập.
    const memberId = currentMemberId();
    const member = allFamilyMembers.find(item => String(item.id) === String(memberId))
        || getMember(memberId);

    if (nameElement) {
        nameElement.textContent = admin
            ? "Quản trị viên"
            : (member?.fullName || "Thành viên");
    }
    if (roleElement) roleElement.textContent = admin ? "Quản trị viên" : "Thành viên";

    if (avatarElement) {
        const avatar = roleData.avatar || "";
        if (avatar) {
            avatarElement.innerHTML = `<img src="${escapeHTML(avatar)}" alt="Ảnh đại diện">`;
            avatarElement.classList.add("has-profile-image");
        } else {
            avatarElement.textContent = getInitials(admin ? "Quản trị viên" : (member?.fullName || "Thành viên"));
            avatarElement.classList.remove("has-profile-image");
        }
    }
}

function openPasswordModal() {
    const modal = $("passwordModal");
    if (!modal) return;
    modal.hidden = false;
    closeProfileDropdown();
    $("currentAccountPassword")?.focus();
}

function closePasswordModal() {
    const modal = $("passwordModal");
    if (modal) modal.hidden = true;
    $("changePasswordForm")?.reset();
    if ($("passwordChangeStatus")) $("passwordChangeStatus").textContent = "";
}

async function handlePasswordChange(event) {
    event.preventDefault();
    const status = $("passwordChangeStatus");
    const button = $("savePasswordButton");
    const currentPassword = $("currentAccountPassword")?.value || "";
    const newPassword = $("newAccountPassword")?.value || "";
    const confirmPassword = $("confirmAccountPassword")?.value || "";
    const user = auth.currentUser;
    if (!user || !user.email) {
        if (status) status.textContent = "Không tìm thấy tài khoản đăng nhập. Vui lòng đăng xuất và đăng nhập lại.";
        return;
    }
    if (!currentPassword) { if (status) status.textContent = "Vui lòng nhập mật khẩu hiện tại."; return; }
    if (newPassword.length < 6) { if (status) status.textContent = "Mật khẩu mới phải có ít nhất 6 ký tự."; return; }
    if (newPassword !== confirmPassword) { if (status) status.textContent = "Hai mật khẩu mới không trùng khớp."; return; }
    if (newPassword === currentPassword) { if (status) status.textContent = "Mật khẩu mới phải khác mật khẩu hiện tại."; return; }
    if (button) button.disabled = true;
    if (status) status.textContent = "Đang xác minh mật khẩu hiện tại...";
    try {
        await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, currentPassword));
        if (status) status.textContent = "Đang cập nhật mật khẩu mới...";
        await updatePassword(auth.currentUser, newPassword);
        if (status) status.textContent = "Đổi mật khẩu thành công.";
        $("changePasswordForm")?.reset();
        setTimeout(() => closePasswordModal(), 1200);
    } catch (error) {
        console.error("Password change error:", error.code, error.message);
        const messages = {
            "auth/wrong-password": "Mật khẩu hiện tại không chính xác.",
            "auth/invalid-credential": "Mật khẩu hiện tại không chính xác.",
            "auth/invalid-login-credentials": "Mật khẩu hiện tại không chính xác.",
            "auth/weak-password": "Mật khẩu mới quá yếu. Hãy dùng ít nhất 6 ký tự.",
            "auth/requires-recent-login": "Phiên đăng nhập đã cũ. Hãy đăng xuất, đăng nhập lại rồi thử đổi mật khẩu.",
            "auth/network-request-failed": "Mất kết nối mạng. Vui lòng thử lại.",
            "auth/too-many-requests": "Bạn đã thử quá nhiều lần. Vui lòng đợi rồi thử lại.",
            "auth/operation-not-allowed": "Firebase chưa bật chức năng Email/Password."
        };
        if (status) status.textContent = messages[error.code] || `Không thể đổi mật khẩu (${error.code || "unknown"}). Vui lòng thử lại.`;
    } finally {
        if (button) button.disabled = false;
    }
}

function readAndResizeAvatar(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error("Không thể đọc ảnh đã chọn."));
        reader.onload = () => {
            const image = new Image();
            image.onerror = () => reject(new Error("Tệp ảnh không hợp lệ."));
            image.onload = () => {
                const canvas = document.createElement("canvas");
                const maxSide = 256;
                const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
                canvas.width = Math.max(1, Math.round(image.width * scale));
                canvas.height = Math.max(1, Math.round(image.height * scale));
                const context = canvas.getContext("2d");
                context.drawImage(image, 0, 0, canvas.width, canvas.height);
                let quality = 0.78;
                let result = canvas.toDataURL("image/jpeg", quality);
                while (result.length > 150000 && quality > 0.35) {
                    quality -= 0.08;
                    result = canvas.toDataURL("image/jpeg", quality);
                }
                if (result.length > 170000) {
                    reject(new Error("Ảnh quá lớn sau khi nén. Vui lòng chọn ảnh khác."));
                    return;
                }
                resolve(result);
            };
            image.src = reader.result;
        };
        reader.readAsDataURL(file);
    });
}

async function handleProfileAvatarChange(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
        alert("Vui lòng chọn một tệp hình ảnh.");
        return;
    }
    if (file.size > 5 * 1024 * 1024) {
        alert("Ảnh gốc phải nhỏ hơn 5 MB.");
        return;
    }
    const user = auth.currentUser;
    if (!user) {
        alert("Phiên đăng nhập không còn hợp lệ. Vui lòng đăng nhập lại.");
        return;
    }

    try {
        const avatar = await readAndResizeAvatar(file);
        await setDoc(doc(db, "roles", user.uid), { avatar }, { merge: true });
        const avatarElement = $("topbarAvatar");
        if (avatarElement) {
            avatarElement.innerHTML = `<img src="${escapeHTML(avatar)}" alt="Ảnh đại diện">`;
            avatarElement.classList.add("has-profile-image");
        }
        alert("Đã cập nhật ảnh đại diện.");
    } catch (error) {
        console.error("Avatar update error:", error);
        alert(error.code === "permission-denied"
            ? "Firestore chưa cho phép cập nhật ảnh đại diện. Hãy cập nhật Security Rules mới."
            : (error.message || "Không thể cập nhật ảnh đại diện."));
    }
}


function setupButtons() {
    const profileButton = $("profileMenuButton");
    const profileDropdown = $("profileDropdown");
    profileButton?.addEventListener("click", () => {
        const open = profileDropdown?.hidden;
        if (profileDropdown) profileDropdown.hidden = !open;
        profileButton.setAttribute("aria-expanded", String(Boolean(open)));
    });
    document.addEventListener("click", event => {
        if (!event.target.closest(".profile-menu-wrap")) closeProfileDropdown();
    });
    $("changeAvatarButton")?.addEventListener("click", () => {
        closeProfileDropdown();
        $("profileAvatarInput")?.click();
    });
    $("profileAvatarInput")?.addEventListener("change", handleProfileAvatarChange);
    $("changePasswordButton")?.addEventListener("click", openPasswordModal);
    $("closePasswordModal")?.addEventListener("click", closePasswordModal);
    $("cancelPasswordChange")?.addEventListener("click", closePasswordModal);
    $("passwordModal")?.addEventListener("click", event => {
        if (event.target === $("passwordModal")) closePasswordModal();
    });
    $("changePasswordForm")?.addEventListener("submit", handlePasswordChange);
    $("overviewBannerUploadButton")?.addEventListener("click", () => $("overviewBannerInput")?.click());
    $("overviewBannerInput")?.addEventListener("change", handleOverviewBannerUpload);
    $("overviewBannerRemoveButton")?.addEventListener("click", handleOverviewBannerReset);

    $("memberAccountForm")?.addEventListener("submit", handleCreateMemberAccount);
    $("adminUsernameForm")?.addEventListener("submit", handleAdminUsernameUpdate);

    renderAccountMemberOptions();

    // Điều khiển sidebar dạng ngăn kéo trên điện thoại.
    const menuButton = document.querySelector(".mobile-menu-button");
    const sidebarBackdrop = $("sidebarBackdrop");

    const closeMobileSidebar = () => {
        document.body.classList.remove("sidebar-open");
        menuButton?.setAttribute("aria-expanded", "false");
    };

    menuButton?.addEventListener("click", () => {
        const isOpen = document.body.classList.toggle("sidebar-open");
        menuButton.setAttribute("aria-expanded", String(isOpen));
    });

    sidebarBackdrop?.addEventListener("click", closeMobileSidebar);

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") closeMobileSidebar();
    });

    document.querySelectorAll(".sidebar .nav-link").forEach(link => {
        link.addEventListener("click", closeMobileSidebar);
    });

    $("addMemberButton")?.addEventListener("click", () => openMemberForm());

    setupTreeControls();
    setupMemoryForm();
    setupBackupImport();

    $("closeFormButton")?.addEventListener(
        "click",
        closeMemberForm
    );

    $("cancelButton")?.addEventListener(
        "click",
        closeMemberForm
    );

    $("logoutButton")?.addEventListener("click", async () => {
        if (!confirm("Bạn có chắc chắn muốn đăng xuất?")) {
            return;
        }

        try {
            await signOut(auth);

            sessionStorage.clear();

            window.location.href = "index.html";

        } catch (error) {
            console.error("Lỗi đăng xuất:", error);
            alert("Không thể đăng xuất. Vui lòng thử lại.");
        }
    });

    $("memberForm")?.addEventListener(
        "submit",
        handleMemberSubmit
    );

    $("photo")?.addEventListener(
        "change",
        handlePhotoUpload
    );

    const birthInput = $("dateOfBirth");
    const deathInput = $("dateOfDeath");

    const today = new Date().toISOString().slice(0, 10);

    if (birthInput) birthInput.max = today;
    if (deathInput) deathInput.max = today;

    if (birthInput && deathInput) {
        birthInput.addEventListener("change", () => {
            deathInput.min = birthInput.value || "";

            if (
                deathInput.value &&
                birthInput.value &&
                deathInput.value < birthInput.value
            ) {
                deathInput.value = "";
            }
        });
    }

    document.addEventListener("click", event => {
        const editButton = event.target.closest("[data-edit]");
        const deleteButton = event.target.closest("[data-delete]");

        if (editButton) {
            if (!isAdmin()) {
                alert("Chỉ quản trị viên mới được chỉnh sửa thành viên.");
                return;
            }

            openMemberForm(editButton.dataset.edit);
        }

        if (deleteButton) {
            deleteMember(deleteButton.dataset.delete);
        }
    });
}


/* =====================================================
   28. FIREBASE AUTHENTICATION
   ===================================================== */

onAuthStateChanged(auth, async user => {
    if (!user) {
        sessionStorage.clear();
        window.location.href = "index.html";
        return;
    }

    try {
        currentUser = user;

        const roleReference = doc(
            db,
            "roles",
            user.uid
        );

        const roleSnapshot = await getDoc(roleReference);

        const roleData = roleSnapshot.exists() ? roleSnapshot.data() : {};
        currentRoleData = roleData;
        const role = roleData.role === "admin" ? "admin" : "member";

        sessionStorage.setItem("kennyLoggedIn", "true");
        sessionStorage.setItem("kennyUserId", user.uid);
        sessionStorage.setItem("kennyUserRole", role);
        sessionStorage.setItem(
            "kennyCurrentMemberId",
            role === "member" ? (roleData.memberId || "") : ""
        );
        renderTopbarProfile(roleData);

        if (firebaseInitialized) return;

        firebaseInitialized = true;

        // Tải dữ liệu từ Firestore.
        await loadFirestoreData();

        // Cập nhật lại tên và ảnh đại diện sau khi hồ sơ thành viên đã được tải.
        // Lần render trước khi tải dữ liệu chỉ có thể hiển thị tên mặc định.
        renderTopbarProfile(roleData);

        // Khởi tạo các chức năng giao diện.
        setupNavigation();
        setupButtons();
        setupSearch();
        setupOtherTrees();

        // Hiển thị dữ liệu.
        renderAll();

    } catch (error) {
        console.error(
            "Lỗi xác minh tài khoản hoặc tải dữ liệu:",
            error
        );

        alert(
            "Không thể xác minh tài khoản hoặc tải dữ liệu.\n\n" +
            (error.message || "Vui lòng kiểm tra kết nối Firebase.")
        );

        try {
            await signOut(auth);
        } catch (signOutError) {
            console.error("Không thể đăng xuất:", signOutError);
        }

        sessionStorage.clear();

        window.location.href = "index.html";
    }
});
