
/* =====================================================
   KENNY FAMILY TREE
   Main JavaScript
   ===================================================== */


/* =====================================================
   1. GENERAL SETTINGS
   ===================================================== */

const STORAGE_KEY = "kennyFamilyMembers";

const $ = (id) => document.getElementById(id);

let members = [];
let currentPhoto = "";

const pageTitles = {
    overview: {
        title: "Dashboard",
        subtitle: "Overview of your family"
    },
    tree: {
        title: "Family Tree",
        subtitle: "Explore your family generations"
    },
    members: {
        title: "Family Members",
        subtitle: "Manage your family members"
    },
    memories: {
        title: "Family Memories",
        subtitle: "Photos, events and family moments"
    },
    settings: {
        title: "Settings",
        subtitle: "Manage your family information"
    },
    other: {
        title: "Khác",
        subtitle: "Quản lý các gia phả khác và quyền truy cập"
    }
};


/* =====================================================
   2. LOAD AND SAVE DATA
   ===================================================== */

function loadMembers() {
    try {
        const savedData = localStorage.getItem(STORAGE_KEY);
        members = savedData ? JSON.parse(savedData) : [];

        if (!Array.isArray(members)) {
            members = [];
        }
    } catch (error) {
        console.error("Cannot load family data:", error);
        members = [];
    }
}


function saveMembers() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(members));
        return true;
    } catch (error) {
        alert("Unable to save data. Your browser storage may be full.");
        console.error("Cannot save family data:", error);
        return false;
    }
}


/* =====================================================
   3. HELPER FUNCTIONS
   ===================================================== */

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, function (character) {
        return {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        }[character];
    });
}


function getMember(id) {
    return members.find(member => String(member.id) === String(id));
}


function getMemberName(id) {
    const member = getMember(id);
    return member ? member.fullName : "Not specified";
}


function birthPeriodFromDate(date) {
    if (!date) return '';
    const year = Number(String(date).slice(0, 4));
    if (!Number.isFinite(year) || year < 1000) return '';
    const start = Math.floor(year / 10) * 10;
    return `${start}-${start + 9}`;
}

function getBirthDisplay(member) {
    if (member.dateOfBirth) return formatDate(member.dateOfBirth);
    if (member.birthPeriod === 'before-1800') return 'Before 1800';
    return member.birthPeriod || '—';
}

function formatDate(date) {
    if (!date) return "—";

    const parsedDate = new Date(date + "T00:00:00");

    if (Number.isNaN(parsedDate.getTime())) {
        return "—";
    }

    return parsedDate.toLocaleDateString("en-GB");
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
    const className = size ? `avatar ${size}` : "avatar";

    if (member.photo) {
        return `
            <img
                class="${className}"
                src="${member.photo}"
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
   4. GENERATION CALCULATION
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

    return Math.max(fatherGeneration, motherGeneration) + 1;
}


function getAllGenerations() {
    if (members.length === 0) return 0;

    return Math.max(
        ...members.map(member => calculateGeneration(member.id))
    );
}


/* =====================================================
   5. DASHBOARD STATISTICS
   ===================================================== */

function renderStatistics() {
    const total = $("totalMembers");
    const generations = $("totalGenerations");
    const living = $("livingMembers");

    const livingCount = members.filter(
        member => !member.dateOfDeath
    ).length;

    if (total) {
        total.textContent = members.length;
    }

    if (generations) {
        generations.textContent = getAllGenerations();
    }

    if (living) {
        living.textContent = livingCount;
    }
}


/* =====================================================
   6. MEMBER RELATIONSHIP OPTIONS
   ===================================================== */

function renderRelationshipOptions() {
    const relationshipFields = [
        {
            id: "fatherId",
            label: "Select Father",
            gender: "Male"
        },
        {
            id: "motherId",
            label: "Select Mother",
            gender: "Female"
        },
        {
            id: "spouseId",
            label: "Select Spouse",
            gender: null
        }
    ];

    relationshipFields.forEach(field => {
        const select = $(field.id);

        if (!select) return;

        const currentValue = select.value;

        const options = members.filter(member => {
            if (String(member.id) === String($("memberId")?.value)) {
                return false;
            }

            if (field.gender && member.gender !== field.gender) {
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

        if (options.some(member => String(member.id) === currentValue)) {
            select.value = currentValue;
        }
    });
}


/* =====================================================
   7. FAMILY TREE
   ===================================================== */

function getChildrenOf(memberId) {
    return members.filter(member =>
        String(member.fatherId || '') === String(memberId) ||
        String(member.motherId || '') === String(memberId)
    );
}

function getPartner(member) {
    if (!member) return null;
    const linkedPartner = member.spouseId ? getMember(member.spouseId) : null;
    if (linkedPartner && String(linkedPartner.id) !== String(member.id)) return linkedPartner;

    // Also recognize one-sided spouse links.
    const reverseLinked = members.find(candidate =>
        String(candidate.id) !== String(member.id) &&
        String(candidate.spouseId || '') === String(member.id)
    );
    if (reverseLinked) return reverseLinked;

    // If spouseId was not filled in, infer the co-parent from shared children.
    // This keeps siblings under one parent couple instead of duplicating a child
    // beneath each parent as two unrelated branches.
    return members.find(candidate => {
        if (String(candidate.id) === String(member.id)) return false;
        return members.some(child =>
            String(child.fatherId || '') === String(member.id) && String(child.motherId || '') === String(candidate.id) ||
            String(child.motherId || '') === String(member.id) && String(child.fatherId || '') === String(candidate.id)
        );
    }) || null;
}

function getChildrenOfParents(parentA, parentB = null) {
    const ids = [parentA?.id, parentB?.id].filter(Boolean).map(String);
    if (!ids.length) return [];
    return members.filter(child => {
        const fatherId = String(child.fatherId || '');
        const motherId = String(child.motherId || '');
        // When both parents are known, require the complete parent pair.
        // Matching either parent alone caused the same child to appear in
        // multiple branches (for example, once below the father and again
        // below the mother).
        if (fatherId && motherId) {
            return ids.includes(fatherId) && ids.includes(motherId);
        }
        const onlyKnownParent = fatherId || motherId;
        return Boolean(onlyKnownParent && ids.includes(onlyKnownParent));
    });
}

function createFamilyUnit(member, partner, visited = new Set()) {
    if (!member || visited.has(String(member.id))) return '';

    const nextVisited = new Set(visited);
    nextVisited.add(String(member.id));
    if (partner) nextVisited.add(String(partner.id));

    const generation = calculateGeneration(member.id);
    const card = (person) => `
        <div class="family-node-card" title="Generation ${calculateGeneration(person.id)}">
            ${createAvatar(person, 'tree-avatar')}
            <div class="family-node-details">
                <strong>${escapeHTML(person.fullName)}</strong>
                <span>${escapeHTML(person.gender || '—')}</span>
                <small>${escapeHTML(getBirthDisplay(person))}</small>
            </div>
            ${isAdmin() ? `<button type="button" class="family-node-edit" data-edit="${escapeHTML(person.id)}" aria-label="Edit ${escapeHTML(person.fullName)}">✎</button>` : ''}
        </div>`;

    const parentIds = [member.id, partner?.id].filter(Boolean).map(String);
    const children = getChildrenOfParents(member, partner).filter(child =>
        !nextVisited.has(String(child.id))
    );

    // A couple is represented as one family unit: parents sit side by side,
    // and the children branch downward from the couple rather than from one parent.
    const childMarkup = children.length ? `
        <ul class="family-children">
            ${children.map(child => {
                const childPartner = getPartner(child);
                const safePartner = childPartner && !nextVisited.has(String(childPartner.id))
                    ? childPartner : null;
                return `<li>${createFamilyUnit(child, safePartner, nextVisited)}</li>`;
            }).join('')}
        </ul>` : '';

    return `
        <div class="family-unit">
            <div class="family-couple">
                ${card(member)}
                ${partner ? `<div class="family-couple-connector"><span>♥</span></div>${card(partner)}` : ''}
            </div>
            ${children.length ? '<div class="family-down-connector"></div>' : ''}
            ${childMarkup}
        </div>`;
}

function renderTreeInto(container) {
    if (!container) return;

    if (members.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">🌳</div>
                <h3>Your family tree is empty</h3>
                <p>Add your first family member and connect their parents to build the tree.</p>
            </div>`;
        return;
    }

    const roots = [];
    const usedAsRoot = new Set();
    members.filter(member => !member.fatherId && !member.motherId).forEach(member => {
        if (usedAsRoot.has(String(member.id))) return;
        const partner = getPartner(member);
        // If this person's spouse already belongs beneath recorded parents,
        // let that parental branch render the couple together there.
        if (partner && (partner.fatherId || partner.motherId)) return;
        roots.push({ member, partner });
        usedAsRoot.add(String(member.id));
        if (partner) usedAsRoot.add(String(partner.id));
    });

    // Include disconnected records so no saved family member disappears.
    const reachable = new Set();
    function markReachable(person) {
        if (!person || reachable.has(String(person.id))) return;
        reachable.add(String(person.id));
        const partner = getPartner(person);
        if (partner) reachable.add(String(partner.id));
        getChildrenOfParents(person, partner).forEach(markReachable);
    }
    roots.forEach(root => {
        markReachable(root.member);
        if (root.partner) markReachable(root.partner);
    });
    const disconnectedAdded = new Set();
    members.filter(member => !reachable.has(String(member.id))).forEach(member => {
        if (disconnectedAdded.has(String(member.id))) return;
        const partner = getPartner(member);
        roots.push({ member, partner });
        disconnectedAdded.add(String(member.id));
        if (partner) disconnectedAdded.add(String(partner.id));
    });

    container.innerHTML = `
        <div class="family-tree-canvas">
            <div class="family-tree-roots">
                ${roots.map(root => createFamilyUnit(root.member, root.partner)).join('')}
            </div>
        </div>`;
}

function renderFamilyTree() {
    renderTreeInto($('familyTree'));
    renderTreeInto($('dashboardTree'));
}


/* =====================================================
   8. FAMILY MEMBER LIST
   ===================================================== */

function renderMemberList(searchText = "") {
    const container = $("memberList");

    if (!container) return;

    const keyword = searchText.trim().toLowerCase();

    const filteredMembers = members.filter(member => {
        const searchContent = [
            member.fullName,
            member.nickname,
            member.hometown,
            member.biography
        ].join(" ").toLowerCase();

        return searchContent.includes(keyword);
    });

    if (filteredMembers.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">👨‍👩‍👧‍👦</div>
                <h3>No family members found</h3>
                <p>Try another search or add a new member.</p>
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
                        ${escapeHTML(member.nickname || "No nickname")}
                    </p>
                </div>
            </div>

            <div class="member-details">
                <div>
                    <span>Gender</span>
                    <strong>
                        ${escapeHTML(member.gender || "—")}
                    </strong>
                </div>

                <div>
                    <span>Birth Period</span>
                    <strong>
                        ${escapeHTML(getBirthDisplay(member))}
                    </strong>
                </div>

                <div>
                    <span>Generation</span>
                    <strong>
                        ${calculateGeneration(member.id)}
                    </strong>
                </div>

                <div>
                    <span>Hometown</span>
                    <strong>
                        ${escapeHTML(member.hometown || "—")}
                    </strong>
                </div>
            </div>

            <div class="member-status">
                <span class="status-dot"></span>
                ${member.dateOfDeath ? "Deceased" : "Living"}
            </div>

            ${isAdmin() ? `<div class="member-actions">
                <button
                    type="button"
                    class="edit-member-button"
                    data-edit="${escapeHTML(member.id)}"
                >
                    Edit
                </button>

                <button
                    type="button"
                    class="delete-member-button"
                    data-delete="${escapeHTML(member.id)}"
                >
                    Delete
                </button>
            </div>` : ''}

        </div>
    `).join("");
}


/* =====================================================
   9. RENDER ALL INFORMATION
   ===================================================== */

function renderAll() {
    renderStatistics();
    renderRelationshipOptions();
    renderFamilyTree();
    renderMemberList($("searchMember")?.value || "");
    updateAdminUI();
    renderPermissionManager();
    renderMemories();
    renderOtherTrees();
}


/* =====================================================
   10. PAGE NAVIGATION
   ===================================================== */

function showPage(pageName) {
    if ((pageName === "settings" || pageName === "other") && !isAdmin()) {
        alert("Chỉ quản trị viên mới được truy cập mục này.");
        pageName = "overview";
    }
    const sections = document.querySelectorAll(".page-section");

    sections.forEach(section => {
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
        const title = $("pageTitle");
        const subtitle = $("pageSubtitle");

        if (title) title.textContent = pageInfo.title;
        if (subtitle) subtitle.textContent = pageInfo.subtitle;
    }

    const formSection = $("memberFormSection");

    if (formSection) {
        formSection.classList.add("hidden");
    }

    window.location.hash = pageName;
}


function setupNavigation() {
    document.querySelectorAll("[data-section]").forEach(link => {
        link.addEventListener("click", function (event) {
            event.preventDefault();

            showPage(this.dataset.section);
        });
    });

    const initialPage = window.location.hash.replace("#", "");

    if (pageTitles[initialPage]) {
        showPage(initialPage);
    } else {
        showPage("overview");
    }
}


/* =====================================================
   11. OPEN AND CLOSE MEMBER FORM
   ===================================================== */

function openMemberForm(memberId = null) {
    if (!isAdmin()) {
        alert("Only administrators can add or edit family members.");
        return;
    }
    // The member form is available only from the Family Members section.
    showPage("members");

    const formSection = $("memberFormSection");
    const form = $("memberForm");
    const formTitle = $("formTitle");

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

        if (formTitle) {
            formTitle.textContent = "Edit Family Member";
        }

        $("memberId").value = member.id;
        $("fullName").value = member.fullName || "";
        $("nickname").value = member.nickname || "";
        $("gender").value = member.gender || "";
        $("birthPeriod").value = member.birthPeriod || birthPeriodFromDate(member.dateOfBirth) || "";
        $("dateOfBirth").value = member.dateOfBirth || "";
        $("dateOfDeath").value = member.dateOfDeath || "";
        $("hometown").value = member.hometown || "";
        $("biography").value = member.biography || "";

        currentPhoto = member.photo || "";

        if ($("photoPreview") && currentPhoto) {
            $("photoPreview").src = currentPhoto;
            $("photoPreview").classList.remove("hidden");
        }

    } else {
        if (formTitle) {
            formTitle.textContent = "Add Family Member";
        }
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
    const formSection = $("memberFormSection");

    if (formSection) {
        formSection.classList.add("hidden");
    }
}


/* =====================================================
   12. ADD OR UPDATE MEMBER
   ===================================================== */

function handleMemberSubmit(event) {
    event.preventDefault();
    if (!isAdmin()) {
        alert("Only administrators can add or edit family members.");
        return;
    }

    const birthDate = $("dateOfBirth")?.value || "";
    const deathDate = $("dateOfDeath")?.value || "";
    if (birthDate && deathDate && deathDate < birthDate) {
        alert("Date of death cannot be earlier than date of birth.");
        $("dateOfDeath")?.focus();
        return;
    }

    const fullName = $("fullName")?.value.trim();

    if (!fullName) {
        alert("Please enter the full name.");
        return;
    }

    const memberId = $("memberId")?.value;

    const existingMember = memberId
        ? getMember(memberId)
        : null;

    const newMember = {
        id: memberId || (
            "member_" + Date.now() + "_" +
            Math.random().toString(36).slice(2, 7)
        ),

        fullName: fullName,
        nickname: $("nickname")?.value.trim() || "",
        gender: $("gender")?.value || "",
        dateOfBirth: $("dateOfBirth")?.value || "",
        birthPeriod: $("birthPeriod")?.value || (birthPeriodFromDate($("dateOfBirth")?.value || "")) || "",
        dateOfDeath: $("dateOfDeath")?.value || "",
        hometown: $("hometown")?.value.trim() || "",

        fatherId: $("fatherId")?.value || "",
        motherId: $("motherId")?.value || "",
        spouseId: $("spouseId")?.value || "",

        biography: $("biography")?.value.trim() || "",
        photo: currentPhoto,

        createdAt: existingMember?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };

    const originalMembers = [...members];

    if (existingMember) {
        members = members.map(member =>
            String(member.id) === String(memberId)
                ? newMember
                : member
        );
    } else {
        members.push(newMember);
    }

    // Avoid assigning a person as their own parent.
    if (
        newMember.fatherId === newMember.id ||
        newMember.motherId === newMember.id
    ) {
        alert("A member cannot be their own parent.");
        members = originalMembers;
        return;
    }

    if (!saveMembers()) {
        members = originalMembers;
        return;
    }

    closeMemberForm();
    renderAll();

    alert(
        existingMember
            ? "Family member updated successfully."
            : "Family member added successfully."
    );
}


/* =====================================================
   13. DELETE MEMBER
   ===================================================== */

function deleteMember(memberId) {
    if (!isAdmin()) {
        alert("Only administrators can delete family members.");
        return;
    }
    const member = getMember(memberId);

    if (!member) return;

    const confirmed = confirm(
        `Are you sure you want to delete ${member.fullName}?`
    );

    if (!confirmed) return;

    const originalMembers = [...members];

    members = members.filter(
        item => String(item.id) !== String(memberId)
    );

    // Remove relationships that refer to the deleted member.
    members = members.map(item => ({
        ...item,

        fatherId:
            String(item.fatherId) === String(memberId)
                ? ""
                : item.fatherId,

        motherId:
            String(item.motherId) === String(memberId)
                ? ""
                : item.motherId,

        spouseId:
            String(item.spouseId) === String(memberId)
                ? ""
                : item.spouseId
    }));

    if (!saveMembers()) {
        members = originalMembers;
        return;
    }

    renderAll();
}


/* =====================================================
   14. PHOTO UPLOAD
   ===================================================== */

function handlePhotoUpload(event) {
    const file = event.target.files[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
        alert("Please select an image file.");
        event.target.value = "";
        return;
    }

    if (file.size > 2 * 1024 * 1024) {
        alert("Image size must be less than 2 MB.");
        event.target.value = "";
        return;
    }

    const reader = new FileReader();

    reader.onload = function (e) {
        currentPhoto = e.target.result;

        if ($("photoPreview")) {
            $("photoPreview").src = currentPhoto;
            $("photoPreview").classList.remove("hidden");
        }
    };

    reader.readAsDataURL(file);
}


/* =====================================================
   15. SEARCH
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
            const memberPage = $("members");

            if (memberPage) {
                showPage("members");
            }

            if (memberSearch) {
                memberSearch.value = this.value;
            }

            renderMemberList(this.value);
        });
    }
}


/* =====================================================
   16. BUTTON EVENTS
   ===================================================== */

function setupButtons() {

    // Only administrators can create family-member records.
    const addMemberButton = $("addMemberButton");

    if (addMemberButton) {
        addMemberButton.addEventListener("click", function () {
            if (!isAdmin()) return alert("Chỉ quản trị viên mới được thêm thành viên.");
            showPage("members");
            openMemberForm();
        });
    }

    setupTreeControls();
    setupMemoryForm();


    // Close form
    const closeButton = $("closeFormButton");
    const cancelButton = $("cancelButton");

    if (closeButton) {
        closeButton.addEventListener("click", closeMemberForm);
    }

    if (cancelButton) {
        cancelButton.addEventListener("click", closeMemberForm);
    }


    // Logout
    const logoutButton = $("logoutButton");

    if (logoutButton) {
        logoutButton.addEventListener("click", function () {
            const confirmed = confirm("Are you sure you want to log out?");

            if (confirmed) {
                sessionStorage.removeItem("kennyLoggedIn");
                window.location.href = "index.html";
            }
        });
    }


    // Member form submission
    const memberForm = $("memberForm");

    if (memberForm) {
        memberForm.addEventListener("submit", handleMemberSubmit);
    }


    // Photo upload
    const photoInput = $("photo");

    if (photoInput) {
        photoInput.addEventListener("change", handlePhotoUpload);
    }

    // Keep date constraints in sync and prevent impossible birth/death dates.
    const birthInput = $("dateOfBirth");
    const deathInput = $("dateOfDeath");
    const today = new Date().toISOString().slice(0, 10);
    if (birthInput) birthInput.max = today;
    if (deathInput) deathInput.max = today;
    if (birthInput && deathInput) {
        birthInput.addEventListener("change", () => {
            deathInput.min = birthInput.value || "";
            if (deathInput.value && birthInput.value && deathInput.value < birthInput.value) {
                deathInput.value = "";
            }
        });
    }


    // Edit and delete buttons
    document.addEventListener("click", function (event) {
        const editButton = event.target.closest("[data-edit]");
        const deleteButton = event.target.closest("[data-delete]");

        if (editButton) {
            if (!isAdmin()) return alert("Only administrators can edit family members.");
            openMemberForm(editButton.dataset.edit);
        }

        if (deleteButton) {
            deleteMember(deleteButton.dataset.delete);
        }
    });
}



/* =====================================================
   16A. ROLES, PERMISSIONS AND FAMILY MEMORIES
   ===================================================== */
const ROLE_STORAGE_KEY = "kennyMemberPermissions";
const MEMORY_STORAGE_KEY = "kennyFamilyMemories";

function currentRole() {
    // The login page/server should set kennyUserRole and kennyCurrentMemberId.
    const id = currentMemberId();
    if (id) return getPermissionMap()[id]?.role || "member";
    return sessionStorage.getItem("kennyUserRole") || "admin";
}
function currentMemberId() {
    return sessionStorage.getItem("kennyCurrentMemberId") || "";
}
function isAdmin() {
    return currentRole() === "admin";
}
function getPermissionMap() {
    try { return JSON.parse(localStorage.getItem(ROLE_STORAGE_KEY) || "{}") || {}; }
    catch (_) { return {}; }
}
function savePermissionMap(map) {
    localStorage.setItem(ROLE_STORAGE_KEY, JSON.stringify(map));
}
function canUploadPhotos() {
    if (isAdmin()) return true;
    const id = currentMemberId();
    return Boolean(id && getPermissionMap()[id]?.canUploadPhotos);
}
function getMemories() {
    try {
        const data = JSON.parse(localStorage.getItem(MEMORY_STORAGE_KEY) || "[]");
        return Array.isArray(data) ? data : [];
    } catch (_) { return []; }
}
function saveMemories(items) {
    try {
        localStorage.setItem(MEMORY_STORAGE_KEY, JSON.stringify(items));
        return true;
    } catch (_) {
        alert("Không thể lưu kỷ niệm. Bộ nhớ trình duyệt có thể đã đầy.");
        return false;
    }
}
function updateAdminUI() {
    const addButton = $("addMemberButton");
    if (addButton) addButton.hidden = !isAdmin();
    const settingsLink = document.querySelector('[data-section="settings"]');
    if (settingsLink) settingsLink.hidden = !isAdmin();
    const otherLink = document.querySelector('[data-section="other"]');
    if (otherLink) otherLink.hidden = !isAdmin();
    const permissionPanel = $("permissionPanel");
    if (permissionPanel) permissionPanel.hidden = !isAdmin();
    const name = document.querySelector(".admin-details strong");
    const role = document.querySelector(".admin-details span");
    if (name) name.textContent = isAdmin() ? "Quản trị viên" : (getMember(currentMemberId())?.fullName || "Thành viên");
    if (role) role.textContent = isAdmin() ? "Family Owner" : "Member";
    const hint = $("memoryPermissionHint");
    if (hint) hint.textContent = isAdmin()
        ? "Administrators can add photos and events."
        : (canUploadPhotos() ? "You are allowed to add family photos." : "You do not have photo-upload permission. Please contact the administrator.");
    const type = $("memoryType");
    const save = $("saveMemoryButton");
    if (type && !isAdmin()) {
        const eventOption = type.querySelector('option[value="event"]');
        if (eventOption) eventOption.disabled = true;
        type.value = "photo";
    }
    if (save) save.disabled = !isAdmin() && !canUploadPhotos();
    const form = $("memoryForm");
    if (form && !isAdmin() && !canUploadPhotos()) form.classList.add("permission-locked");
    else if (form) form.classList.remove("permission-locked");
}
function renderPermissionManager() {
    const container = $("permissionManager");
    if (!container || !isAdmin()) return;
    const permissions = getPermissionMap();
    if (!members.length) {
        container.innerHTML = '<p class="muted-note">Hãy thêm thành viên trước khi phân quyền.</p>';
        return;
    }
    container.innerHTML = `
      <div class="permission-table-wrap"><table class="permission-table">
        <thead><tr><th>Family member</th><th>Role</th><th>Can upload photos</th></tr></thead>
        <tbody>${members.map(member => {
            const p = permissions[String(member.id)] || {};
            return `<tr>
              <td>${escapeHTML(member.fullName || "Chưa đặt tên")}</td>
              <td><select data-role-member="${escapeHTML(member.id)}">
                <option value="member" ${p.role !== "admin" ? "selected" : ""}>Member</option>
                <option value="admin" ${p.role === "admin" ? "selected" : ""}>Administrator</option>
              </select></td>
              <td><input type="checkbox" data-photo-member="${escapeHTML(member.id)}" ${p.canUploadPhotos ? "checked" : ""} aria-label="Cho phép thêm ảnh"></td>
            </tr>`;
        }).join("")}</tbody>
      </table></div>`;
    container.querySelectorAll("[data-role-member]").forEach(select => {
        select.addEventListener("change", () => {
            const map = getPermissionMap(), id = select.dataset.roleMember;
            map[id] = { ...(map[id] || {}), role: select.value, canUploadPhotos: Boolean(map[id]?.canUploadPhotos) };
            savePermissionMap(map);
        });
    });
    container.querySelectorAll("[data-photo-member]").forEach(input => {
        input.addEventListener("change", () => {
            const map = getPermissionMap(), id = input.dataset.photoMember;
            map[id] = { ...(map[id] || {}), role: map[id]?.role || "member", canUploadPhotos: input.checked };
            savePermissionMap(map);
        });
    });
}
function renderMemories() {
    const container = $("memoryList");
    if (!container) return;
    const items = getMemories().sort((a,b) => (b.createdAt || 0) - (a.createdAt || 0));
    if (!items.length) {
        container.innerHTML = '<div class="empty-state"><div class="empty-icon">📷</div><h3>Chưa có kỷ niệm</h3><p>Hãy thêm hình ảnh hoặc sự kiện đầu tiên.</p></div>';
        return;
    }
    container.innerHTML = items.map(item => `
      <article class="memory-card">
        ${item.photo ? `<img src="${item.photo}" alt="${escapeHTML(item.title)}">` : '<div class="memory-event-icon">♡</div>'}
        <div class="memory-card-body"><span>${item.type === "event" ? "Sự kiện gia đình" : "Ảnh kỷ niệm"}</span>
        <h3>${escapeHTML(item.title)}</h3><small>${escapeHTML(item.date || "")}</small>
        <p>${escapeHTML(item.description || "")}</p></div>
      </article>`).join("");
}
function setupTreeControls() {
    const tree = $("familyTree");
    const label = $("treeZoomLabel");
    if (!tree) return;
    let zoom = 100;
    const apply = () => {
        const canvas = tree.querySelector(".family-tree-canvas");
        if (canvas) canvas.style.zoom = String(zoom / 100);
        if (label) label.textContent = `${zoom}%`;
    };
    $("treeZoomIn")?.addEventListener("click", () => { zoom = Math.min(160, zoom + 10); apply(); });
    $("treeZoomOut")?.addEventListener("click", () => { zoom = Math.max(50, zoom - 10); apply(); });
    $("treeFullscreen")?.addEventListener("click", async () => {
        const panel = $("treePanel");
        try {
            if (!document.fullscreenElement) await panel.requestFullscreen();
            else await document.exitFullscreen();
        } catch (error) { alert("Trình duyệt không hỗ trợ chế độ toàn màn hình."); }
    });
    document.addEventListener("fullscreenchange", () => {
        $("treePanel")?.classList.toggle("tree-is-fullscreen", Boolean(document.fullscreenElement));
    });
    const observer = new MutationObserver(apply);
    observer.observe(tree, { childList: true, subtree: true });
}
function setupMemoryForm() {
    const form = $("memoryForm");
    if (!form) return;
    $("memoryType")?.addEventListener("change", () => {
        const isPhoto = $("memoryType").value === "photo";
        $("memoryPhotoGroup").hidden = !isPhoto;
    });
    form.addEventListener("submit", async event => {
        event.preventDefault();
        const type = $("memoryType").value;
        if (type === "event" && !isAdmin()) {
            alert("Only administrators can add family events."); return;
        }
        if (type === "photo" && !canUploadPhotos()) {
            alert("You have not been granted permission to upload family photos."); return;
        }
        const file = $("memoryPhoto").files?.[0];
        if (type === "photo" && file && file.size > 2 * 1024 * 1024) {
            alert("Ảnh phải nhỏ hơn 2 MB."); return;
        }
        let photo = "";
        if (type === "photo" && file) {
            photo = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = e => resolve(e.target.result);
                reader.onerror = reject;
                reader.readAsDataURL(file);
            }).catch(() => "");
        }
        const items = getMemories();
        items.push({
            id: `memory-${Date.now()}`,
            type,
            title: $("memoryTitle").value.trim(),
            date: $("memoryDate").value,
            description: $("memoryDescription").value.trim(),
            photo,
            createdAt: Date.now(),
            createdBy: currentMemberId() || "admin"
        });
        if (saveMemories(items)) {
            form.reset();
            $("memoryPhotoGroup").hidden = false;
            renderMemories();
            alert("Đã lưu kỷ niệm gia đình.");
        }
    });
}

/* =====================================================
   16B. OTHER FAMILY TREES (ADMIN ONLY)
   ===================================================== */
const OTHER_TREES_STORAGE_KEY = "kennyOtherFamilyTrees";

function getOtherTrees() {
    try {
        const value = JSON.parse(localStorage.getItem(OTHER_TREES_STORAGE_KEY) || "[]");
        return Array.isArray(value) ? value : [];
    } catch (_) { return []; }
}

function saveOtherTrees(items) {
    try {
        localStorage.setItem(OTHER_TREES_STORAGE_KEY, JSON.stringify(items));
        return true;
    } catch (_) {
        alert("Không thể lưu danh sách gia phả. Bộ nhớ trình duyệt có thể đã đầy.");
        return false;
    }
}

function renderOtherTrees() {
    const container = $("otherTreeList");
    if (!container || !isAdmin()) return;
    const trees = getOtherTrees();
    if (!trees.length) {
        container.innerHTML = '<div class="empty-state"><div class="empty-icon">♧</div><h3>Chưa có gia phả khác</h3><p>Thêm gia phả đầu tiên để quản lý tại đây.</p></div>';
        return;
    }
    container.innerHTML = trees.map(tree => `
      <article class="other-tree-card">
        <div class="other-tree-card-heading">
          <div><h3>${escapeHTML(tree.name)}</h3><p>${escapeHTML(tree.description || "Chưa có mô tả")}</p></div>
          <button type="button" class="delete-member-button" data-delete-other-tree="${escapeHTML(tree.id)}">Xóa</button>
        </div>
        <div class="other-tree-access">
          <strong>Thành viên được phân quyền xem</strong>
          <div class="other-tree-member-options">
            ${members.map(member => `<label><input type="checkbox" data-other-tree="${escapeHTML(tree.id)}" data-other-member="${escapeHTML(member.id)}" ${(tree.allowedMemberIds || []).map(String).includes(String(member.id)) ? "checked" : ""}> ${escapeHTML(member.fullName || "Thành viên")}</label>`).join("") || '<span class="muted-note">Chưa có thành viên để phân quyền.</span>'}
          </div>
        </div>
      </article>`).join("");
}

function setupOtherTrees() {
    const form = $("otherTreeForm");
    if (form) form.addEventListener("submit", event => {
        event.preventDefault();
        if (!isAdmin()) return alert("Chỉ quản trị viên mới được thêm gia phả.");
        const name = $("otherTreeName").value.trim();
        if (!name) return;
        const trees = getOtherTrees();
        trees.push({ id: "other-tree-" + Date.now(), name, description: $("otherTreeDescription").value.trim(), allowedMemberIds: [], createdAt: Date.now() });
        if (saveOtherTrees(trees)) {
            form.reset();
            renderOtherTrees();
        }
    });

    const container = $("otherTreeList");
    if (!container) return;
    container.addEventListener("change", event => {
        const checkbox = event.target.closest("[data-other-tree][data-other-member]");
        if (!checkbox || !isAdmin()) return;
        const trees = getOtherTrees();
        const tree = trees.find(item => String(item.id) === String(checkbox.dataset.otherTree));
        if (!tree) return;
        const ids = new Set((tree.allowedMemberIds || []).map(String));
        if (checkbox.checked) ids.add(String(checkbox.dataset.otherMember));
        else ids.delete(String(checkbox.dataset.otherMember));
        tree.allowedMemberIds = [...ids];
        saveOtherTrees(trees);
    });
    container.addEventListener("click", event => {
        const button = event.target.closest("[data-delete-other-tree]");
        if (!button || !isAdmin()) return;
        if (!confirm("Bạn có chắc muốn xóa gia phả này khỏi danh sách?")) return;
        saveOtherTrees(getOtherTrees().filter(item => String(item.id) !== String(button.dataset.deleteOtherTree)));
        renderOtherTrees();
    });
}

  /* =====================================================
   17. INITIALIZE APPLICATION WITH FIREBASE
   ===================================================== */

async function initializeFamilyApp() {

    try {
        // Connect to Firebase
        const firebase = await import("./firebase.js");

        const {
            auth,
            db,
            onAuthStateChanged,
            doc,
            getDoc
        } = firebase;

        // Wait for Firebase to restore the login session
        const user = await new Promise((resolve) => {
            let unsubscribe;

            unsubscribe = onAuthStateChanged(auth, (currentUser) => {
                if (unsubscribe) unsubscribe();
                resolve(currentUser);
            });
        });

        // Require Firebase authentication
        if (!user) {
            sessionStorage.clear();
            window.location.href = "index.html";
            return;
        }

        // Read the actual role from Firestore
        const roleRef = doc(db, "roles", user.uid);
        const roleSnapshot = await getDoc(roleRef);

        const role = roleSnapshot.exists()
            ? roleSnapshot.data().role
            : "member";

        // Save authenticated session information
        sessionStorage.setItem("kennyLoggedIn", "true");
        sessionStorage.setItem("kennyUserRole", role);
        sessionStorage.setItem("kennyUserId", user.uid);

        // Load existing local data for now.
        // We will connect these data to Firestore in the next steps.
        loadMembers();

        setupNavigation();
        setupButtons();
        setupSearch();
        setupOtherTrees();

        renderAll();

    } catch (error) {
        console.error("Firebase initialization error:", error);

        alert(
            "Không thể kết nối Firebase. " +
            "Vui lòng kiểm tra cấu hình và đăng nhập lại."
        );
    }
}


// Start application after HTML is loaded.
if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        initializeFamilyApp
    );
} else {
    initializeFamilyApp();
}
