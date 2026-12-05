/* Kenny Family Tree - Vietnamese / English language switcher */
(() => {
    const STORAGE_KEY = "kennyLanguage";
    const translations = {
        "Khác":"Khác", "Add another family tree":"Thêm gia phả khác",
        "Family Memories":"Kỷ niệm gia đình",
        "Preserve family photos, events and meaningful moments.":"Lưu giữ hình ảnh, sự kiện và những khoảnh khắc của gia đình.",
        "Content type":"Loại nội dung", "Family photo":"Ảnh kỷ niệm", "Family event":"Sự kiện gia đình",
        "Title":"Tiêu đề", "For example: Family reunion":"Ví dụ: Tết sum vầy", "Date":"Ngày",
        "Photo (maximum 2 MB)":"Ảnh (tối đa 2 MB)", "Description":"Mô tả",
        "Write a story or memory...":"Ghi lại câu chuyện hoặc kỷ niệm...", "Save memory":"Lưu kỷ niệm",
        "No memories yet":"Chưa có kỷ niệm", "Add your first family photo or event.":"Hãy thêm hình ảnh hoặc sự kiện đầu tiên.",
        "Member permissions":"Phân quyền thành viên", "Only administrators can change roles and photo-upload permissions.":"Chỉ quản trị viên được thay đổi vai trò và quyền tải ảnh.",
        "Administrator":"Quản trị viên", "Member":"Thành viên", "Allow photo uploads":"Cho phép thêm ảnh",
        "Family member":"Thành viên gia đình", "Role":"Vai trò", "Can upload photos":"Được thêm ảnh",
        "Only administrators can add or edit family members.":"Chỉ quản trị viên mới được thêm hoặc chỉnh sửa thành viên.",
        "Only administrators can delete family members.":"Chỉ quản trị viên mới được xóa thành viên.",
        "Only administrators can edit family members.":"Chỉ quản trị viên mới được chỉnh sửa thành viên.",
        "Only administrators can access Settings and permissions.":"Chỉ quản trị viên mới được truy cập mục Cài đặt và phân quyền.",
        "Only administrators can add family events.":"Chỉ quản trị viên mới được thêm sự kiện gia đình.",
        "You have not been granted permission to upload family photos.":"Bạn chưa được cấp quyền thêm ảnh kỷ niệm.",
        "Administrators can add photos and events.":"Quản trị viên có thể thêm ảnh và sự kiện.",
        "You are allowed to add family photos.":"Bạn được cấp quyền thêm ảnh kỷ niệm.",
        "You do not have photo-upload permission. Please contact the administrator.":"Bạn chưa được cấp quyền thêm ảnh. Vui lòng liên hệ quản trị viên.",
        "Family Owner":"Chủ gia đình",
        "WORKSPACE":"KHÔNG GIAN LÀM VIỆC", "Dashboard":"Tổng quan", "Family Tree":"Gia phả",
        "Family Members":"Thành viên gia đình", "MANAGEMENT":"QUẢN LÝ", "Family Events":"Sự kiện gia đình",
        "SOON":"SẮP RA MẮT", "Photo Gallery":"Thư viện ảnh", "Settings":"Cài đặt",
        "Family Heritage":"Di sản gia đình", "Preserve your story. Connect every generation.":"Lưu giữ câu chuyện gia đình. Kết nối mọi thế hệ.",
        "Sign Out":"Đăng xuất", "FAMILY MANAGEMENT":"QUẢN LÝ GIA ĐÌNH", "Welcome back. Here is your family overview.":"Chào mừng trở lại. Đây là tổng quan gia đình của bạn.",
        "Search family members...":"Tìm kiếm thành viên gia đình...", "Administrator":"Quản trị viên", "Family Owner":"Chủ gia đình",
        "FAMILY MANAGEMENT SYSTEM":"HỆ THỐNG QUẢN LÝ GIA ĐÌNH", "Your family story,":"Câu chuyện gia đình của bạn,", "all in one place.":"được lưu giữ tại một nơi.",
        "Manage your family records and keep every generation connected.":"Quản lý hồ sơ gia đình và kết nối các thế hệ.", "Add Family Member":"Thêm thành viên", "Manage Family Members":"Quản lý thành viên gia đình",
        "Overview":"Tổng quan", "Key information about your family.":"Thông tin chính về gia đình bạn.", "Live data":"Dữ liệu trực tiếp",
        "ALL TIME":"TỔNG CỘNG", "Total Members":"Tổng thành viên", "Registered family profiles":"Hồ sơ thành viên đã đăng ký",
        "Generations":"Thế hệ", "FAMILY TREE":"GIA PHẢ", "Generations recorded":"Số thế hệ đã ghi nhận", "CURRENT":"HIỆN TẠI",
        "Living Members":"Thành viên còn sống", "Active family records":"Hồ sơ thành viên hiện tại", "Family Overview":"Tổng quan gia đình",
        "A quick look at your family generations.":"Thông tin nhanh về các thế hệ trong gia đình.", "View Family Tree":"Xem gia phả",
        "Quick Actions":"Thao tác nhanh", "Common management tasks.":"Các thao tác quản lý thường dùng.", "Add New Member":"Thêm thành viên mới", "Open the member directory":"Mở danh sách thành viên",
        "Create a family profile":"Tạo hồ sơ gia đình", "Explore Family Tree":"Khám phá gia phả", "View family generations":"Xem các thế hệ gia đình",
        "Member Directory":"Danh sách thành viên", "Browse all profiles":"Xem tất cả hồ sơ", "Explore your family history across generations.":"Khám phá lịch sử gia đình qua các thế hệ.",
        "Generation Structure":"Cấu trúc thế hệ", "Members are grouped by their recorded parents.":"Thành viên được sắp xếp theo thông tin cha mẹ đã nhập.",
        "Family members":"Thành viên gia đình", "The generation number is calculated from each member's recorded father and mother.":"Số thế hệ được tính dựa trên thông tin cha và mẹ của từng thành viên.",
        "No family members yet. Add your first member to begin.":"Chưa có thành viên. Hãy thêm thành viên đầu tiên để bắt đầu.",
        "View, search and manage your family profiles.":"Xem, tìm kiếm và quản lý hồ sơ gia đình.", "All registered family members":"Tất cả thành viên đã đăng ký",
        "Search name, nickname or hometown...":"Tìm tên, biệt danh hoặc quê quán...", "No members found.":"Không tìm thấy thành viên.",
        "Create or update a family member's personal record.":"Tạo hoặc cập nhật hồ sơ cá nhân của thành viên.", "Back to Members":"Quay lại danh sách",
        "Personal Information":"Thông tin cá nhân", "Basic details about this family member.":"Thông tin cơ bản về thành viên này.",
        "Full Name":"Họ và tên", "Enter full name":"Nhập họ và tên", "Nickname":"Tên thường gọi", "Enter nickname":"Nhập tên thường gọi",
        "Gender":"Giới tính", "Select gender":"Chọn giới tính", "Male":"Nam", "Female":"Nữ", "Other":"Khác",
        "Hometown":"Quê quán", "Enter hometown":"Nhập quê quán", "Approximate Birth Period":"Khoảng năm sinh (ước tính)", "Choose the exact day, month and year, or leave blank if unknown.":"Chọn ngày, tháng, năm sinh chính xác hoặc để trống nếu không rõ.", "Use this only when the exact date of birth is unknown.":"Chỉ sử dụng mục này khi không biết ngày sinh chính xác.", "Date of death cannot be earlier than date of birth.":"Ngày mất không thể trước ngày sinh.", "1800–1809":"1800–1809", "1810–1819":"1810–1819", "1820–1829":"1820–1829", "1830–1839":"1830–1839", "1840–1849":"1840–1849", "1850–1859":"1850–1859", "1860–1869":"1860–1869", "1870–1879":"1870–1879", "1880–1889":"1880–1889", "1890–1899":"1890–1899", "1900–1909":"1900–1909", "1910–1919":"1910–1919", "1920–1929":"1920–1929", "1930–1939":"1930–1939", "1940–1949":"1940–1949", "1950–1959":"1950–1959", "1960–1969":"1960–1969", "1970–1979":"1970–1979", "1980–1989":"1980–1989", "1990–1999":"1990–1999", "2000–2009":"2000–2009", "2010–2019":"2010–2019", "2020–2029":"2020–2029", "Birth Period":"Giai đoạn năm sinh", "Select birth period":"Chọn giai đoạn năm sinh", "Before 1800":"Trước năm 1800", "Birth Period":"Giai đoạn năm sinh", "Date of Birth":"Ngày sinh", "Date of Death":"Ngày mất",
        "Profile Photo":"Ảnh đại diện", "Profile photo preview":"Xem trước ảnh đại diện", "Image file, maximum 2 MB.":"Tệp hình ảnh, dung lượng tối đa 2 MB.",
        "Family Relationships":"Quan hệ gia đình", "Connect this member to other family members.":"Kết nối thành viên này với những người thân khác.",
        "Father":"Cha", "Select father":"Chọn cha", "Mother":"Mẹ", "Select mother":"Chọn mẹ", "Spouse":"Vợ / Chồng", "Select spouse":"Chọn vợ / chồng",
        "Biography":"Tiểu sử", "Record important stories and memories.":"Ghi lại những câu chuyện và kỷ niệm quan trọng.",
        "Personal Story":"Câu chuyện cá nhân", "Write this family member's story...":"Viết câu chuyện về thành viên này...", "Save Member":"Lưu thành viên", "Cancel":"Hủy",
        "Important occasions and milestones.":"Những dịp và cột mốc quan trọng.", "This section is ready for the next development stage.":"Mục này sẽ được phát triển trong giai đoạn tiếp theo.",
        "Collect and preserve your family memories.":"Thu thập và lưu giữ những kỷ niệm gia đình.", "Application Name":"Tên ứng dụng", "Family Management":"Quản lý gia đình",
        "Data Storage":"Lưu trữ dữ liệu", "Family records saved in this browser":"Dữ liệu gia đình được lưu trong trình duyệt này", "Local Storage":"Bộ nhớ trình duyệt",
        "Application Version":"Phiên bản ứng dụng", "Current release":"Phiên bản hiện tại", "Preserving our family heritage":"Gìn giữ di sản gia đình",
        "Add Member":"Thêm thành viên", "Generation":"Thế hệ", "Living":"Còn sống", "Deceased":"Đã mất", "Edit":"Sửa", "Delete":"Xóa",
        "Your family tree is empty":"Gia phả của bạn đang trống", "Add your first family member to begin.":"Thêm thành viên đầu tiên để bắt đầu.",
        "No family members found":"Không tìm thấy thành viên gia đình", "Try another search or add a new member.":"Hãy thử tìm kiếm khác hoặc thêm thành viên mới.",
        "Edit Family Member":"Chỉnh sửa thành viên", "Please enter the full name.":"Vui lòng nhập họ và tên.",
        "A member cannot be their own parent.":"Một người không thể là cha hoặc mẹ của chính mình.",
        "Family member updated successfully.":"Cập nhật thành viên thành công.", "Family member added successfully.":"Thêm thành viên thành công.",
        "Are you sure you want to delete":"Bạn có chắc muốn xóa", "Please select an image file.":"Vui lòng chọn tệp hình ảnh.",
        "Image size must be less than 2 MB.":"Dung lượng ảnh phải nhỏ hơn 2 MB.",
        "Unable to save data. Your browser storage may be full.":"Không thể lưu dữ liệu. Bộ nhớ trình duyệt có thể đã đầy."
    };

    let currentLanguage = localStorage.getItem(STORAGE_KEY) || "vi";
    const originalText = new WeakMap();
    const originalAttributes = new WeakMap();

    function translateTextNode(node) {
        if (!originalText.has(node)) originalText.set(node, node.nodeValue);
        const original = originalText.get(node);
        const trimmed = original.trim();
        if (!trimmed) return;
        const translated = currentLanguage === "vi"
            ? (translations[trimmed] || trimmed)
            : (Object.keys(translations).find(key => translations[key] === trimmed) || trimmed);
        const leading = original.match(/^\s*/)?.[0] || "";
        const trailing = original.match(/\s*$/)?.[0] || "";
        const nextValue = leading + translated + trailing;
        if (node.nodeValue !== nextValue) node.nodeValue = nextValue;
    }

    function translateElement(element) {
        if (element.nodeType === Node.TEXT_NODE) {
            translateTextNode(element);
            return;
        }
        if (element.nodeType !== Node.ELEMENT_NODE) return;
        if (element.id === "languageSelect") return;
        element.childNodes.forEach(translateElement);
        ["placeholder", "title", "aria-label", "alt"].forEach(attribute => {
            if (!element.hasAttribute(attribute)) return;
            if (!originalAttributes.has(element)) originalAttributes.set(element, {});
            const saved = originalAttributes.get(element);
            if (!(attribute in saved)) saved[attribute] = element.getAttribute(attribute);
            const value = saved[attribute];
            element.setAttribute(attribute, currentLanguage === "vi" ? (translations[value] || value) : value);
        });
    }

    function applyLanguage(language) {
        currentLanguage = language === "en" ? "en" : "vi";
        localStorage.setItem(STORAGE_KEY, currentLanguage);
        document.documentElement.lang = currentLanguage === "vi" ? "vi" : "en";
        translateElement(document.body);
        const selector = document.getElementById("languageSelect");
        if (selector) selector.value = currentLanguage;
        document.dispatchEvent(new CustomEvent("kennyLanguageChanged", { detail: { language: currentLanguage } }));
    }

    document.addEventListener("DOMContentLoaded", () => {
        const selector = document.getElementById("languageSelect");
        if (selector) selector.addEventListener("change", () => applyLanguage(selector.value));
        applyLanguage(currentLanguage);
        const observer = new MutationObserver(records => {
            records.forEach(record => {
                record.addedNodes.forEach(node => translateElement(node));
                if (record.type === "characterData") translateTextNode(record.target);
            });
        });
        observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    });

    window.KennyLanguage = {
        get: () => currentLanguage,
        t: value => currentLanguage === "vi" ? (translations[value] || value) : value,
        set: applyLanguage
    };
})();
