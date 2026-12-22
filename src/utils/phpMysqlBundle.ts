export interface BundleFile {
  id: string;
  filename: string;
  language: string;
  content: string;
}

export const PHP_MYSQL_BUNDLE: BundleFile[] = [
  {
    id: 'schema',
    filename: 'schema.sql',
    language: 'SQL (MySQL 8)',
    content: `CREATE DATABASE IF NOT EXISTS employee_directory
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE employee_directory;

CREATE TABLE IF NOT EXISTS employees (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  employee_code VARCHAR(20) NOT NULL UNIQUE,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  phone VARCHAR(40) NOT NULL,
  job_title VARCHAR(120) NOT NULL,
  department VARCHAR(80) NOT NULL,
  location VARCHAR(120) NOT NULL,
  employment_status ENUM('Active', 'Remote', 'On Leave') NOT NULL DEFAULT 'Active',
  manager_name VARCHAR(120) DEFAULT '',
  start_date DATE NOT NULL,
  avatar_url MEDIUMTEXT,
  skills VARCHAR(255) DEFAULT '',
  bio TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_department (department),
  INDEX idx_full_name (full_name)
);

INSERT INTO employees (employee_code, full_name, email, phone, job_title, department, location, employment_status, manager_name, start_date, skills)
VALUES
  ('EMP-1001', 'Elena Rostova', 'elena.rostova@meridian.io', '+1 (415) 555-0142', 'VP of Engineering', 'Engineering', 'San Francisco, CA', 'Active', 'Executive Team', '2020-04-12', 'Distributed Systems, Go, Cloud Infrastructure'),
  ('EMP-1002', 'Marcus Chen', 'marcus.chen@meridian.io', '+1 (206) 555-0198', 'Staff Software Architect', 'Engineering', 'Seattle, WA', 'Active', 'Elena Rostova', '2021-08-03', 'TypeScript, MySQL, Kubernetes'),
  ('EMP-1003', 'Priya Nair', 'priya.nair@meridian.io', '+1 (212) 555-0174', 'Director of Product Design', 'Design', 'New York, NY', 'Active', 'Executive Team', '2020-11-09', 'Design Systems, Figma, Accessibility');
`,
  },
  {
    id: 'db',
    filename: 'db.php',
    language: 'PHP 8 (PDO)',
    content: `<?php
declare(strict_types=1);

$host = getenv('DB_HOST') ?: '127.0.0.1';
$dbname = getenv('DB_NAME') ?: 'employee_directory';
$username = getenv('DB_USER') ?: 'root';
$password = getenv('DB_PASS') ?: '';

$dsn = "mysql:host={$host};dbname={$dbname};charset=utf8mb4";

$options = [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES => false,
];

$pdo = new PDO($dsn, $username, $password, $options);
`,
  },
  {
    id: 'index',
    filename: 'index.php',
    language: 'HTML + Bootstrap 5 + PHP',
    content: `<?php
declare(strict_types=1);
require_once __DIR__ . '/db.php';

function sanitizeAvatarUrl(string $raw): ?string
{
    $trimmed = trim($raw);
    if ($trimmed === '') {
        return '';
    }
    if (strlen($trimmed) > 700000) {
        return null;
    }
    if (preg_match('#^data:image/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$#i', $trimmed) === 1) {
        return $trimmed;
    }
    if (filter_var($trimmed, FILTER_VALIDATE_URL) !== false && str_starts_with(strtolower($trimmed), 'https://')) {
        return $trimmed;
    }
    return null;
}

$error = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['action'])) {
    $action = $_POST['action'];
    $fullName = trim($_POST['full_name'] ?? '');
    $email = trim($_POST['email'] ?? '');
    $phone = trim($_POST['phone'] ?? '');
    $jobTitle = trim($_POST['job_title'] ?? '');
    $department = trim($_POST['department'] ?? '');
    $location = trim($_POST['location'] ?? '');
    $status = trim($_POST['employment_status'] ?? 'Active');
    $startDate = trim($_POST['start_date'] ?? date('Y-m-d'));
    $avatarUrl = sanitizeAvatarUrl((string) ($_POST['avatar_url'] ?? ''));

    if (!in_array($status, ['Active', 'Remote', 'On Leave'], true)) {
        $status = 'Active';
    }

    if ($fullName === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || $jobTitle === '') {
        $error = 'Please provide a valid full name, corporate email, and job title.';
    } elseif ($avatarUrl === null) {
        $error = 'Profile photo must be a valid camera selfie, uploaded image, or HTTPS URL under 500 KB.';
    } elseif ($action === 'create') {
        $code = 'EMP-' . random_int(1100, 9999);
        $stmt = $pdo->prepare(
            'INSERT INTO employees (employee_code, full_name, email, phone, job_title, department, location, employment_status, start_date, avatar_url)
             VALUES (:code, :full_name, :email, :phone, :job_title, :department, :location, :status, :start_date, :avatar_url)'
        );
        $stmt->execute([
            ':code' => $code,
            ':full_name' => $fullName,
            ':email' => $email,
            ':phone' => $phone,
            ':job_title' => $jobTitle,
            ':department' => $department,
            ':location' => $location,
            ':status' => $status,
            ':start_date' => $startDate,
            ':avatar_url' => $avatarUrl,
        ]);
        header('Location: index.php');
        exit;
    } elseif ($action === 'update') {
        $id = (int) ($_POST['id'] ?? 0);
        if ($id > 0) {
            $stmt = $pdo->prepare(
                'UPDATE employees
                 SET full_name = :full_name,
                     email = :email,
                     phone = :phone,
                     job_title = :job_title,
                     department = :department,
                     location = :location,
                     employment_status = :status,
                     start_date = :start_date,
                     avatar_url = :avatar_url
                 WHERE id = :id'
            );
            $stmt->execute([
                ':id' => $id,
                ':full_name' => $fullName,
                ':email' => $email,
                ':phone' => $phone,
                ':job_title' => $jobTitle,
                ':department' => $department,
                ':location' => $location,
                ':status' => $status,
                ':start_date' => $startDate,
                ':avatar_url' => $avatarUrl,
            ]);
        }
        header('Location: index.php');
        exit;
    }
}

$q = trim($_GET['q'] ?? '');
$dept = trim($_GET['department'] ?? '');

$sql = 'SELECT * FROM employees WHERE 1=1';
$params = [];

if ($q !== '') {
    $sql .= ' AND (full_name LIKE :q OR email LIKE :q OR job_title LIKE :q OR department LIKE :q OR location LIKE :q OR employee_code LIKE :q)';
    $params[':q'] = "%{$q}%";
}
if ($dept !== '' && $dept !== 'All') {
    $sql .= ' AND department = :dept';
    $params[':dept'] = $dept;
}
$sql .= ' ORDER BY full_name ASC';

$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$employees = $stmt->fetchAll();
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Employee Directory</title>
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
</head>
<body class="bg-light">
  <nav class="navbar navbar-expand-lg bg-white border-bottom">
    <div class="container">
      <a class="navbar-brand fw-semibold" href="index.php">Meridian Directory</a>
      <button type="button" class="btn btn-primary btn-sm" id="openAddModalBtn">Add Employee</button>
    </div>
  </nav>

  <main class="container py-4">
    <?php if ($error !== ''): ?>
      <div class="alert alert-danger"><?= htmlspecialchars($error, ENT_QUOTES, 'UTF-8') ?></div>
    <?php endif; ?>

    <form class="row g-2 mb-4" method="get" action="index.php">
      <div class="col-md-6">
        <input type="search" name="q" class="form-control" placeholder="Search name, title, email, ID, or location..." value="<?= htmlspecialchars($q, ENT_QUOTES, 'UTF-8') ?>">
      </div>
      <div class="col-md-3">
        <select name="department" class="form-select">
          <option value="All">All Departments</option>
          <?php foreach (['Engineering', 'Product', 'Design', 'Operations', 'People', 'Finance'] as $d): ?>
            <option value="<?= $d ?>" <?= $dept === $d ? 'selected' : '' ?>><?= $d ?></option>
          <?php endforeach; ?>
        </select>
      </div>
      <div class="col-md-3 d-flex gap-2">
        <button type="submit" class="btn btn-dark w-100">Search</button>
        <a href="index.php" class="btn btn-outline-secondary">Reset</a>
      </div>
    </form>

    <div class="card border">
      <div class="table-responsive">
        <table class="table table-hover align-middle mb-0">
          <thead class="table-light">
            <tr>
              <th>Employee</th>
              <th>Role &amp; Department</th>
              <th>Location</th>
              <th>Contact</th>
              <th>Status</th>
              <th class="text-end">Actions</th>
            </tr>
          </thead>
          <tbody>
            <?php if (empty($employees)): ?>
              <tr><td colspan="6" class="text-center py-4 text-muted">No employees match your search.</td></tr>
            <?php else: ?>
              <?php foreach ($employees as $emp):
                $safeAvatar = sanitizeAvatarUrl((string) ($emp['avatar_url'] ?? '')) ?? '';
                $parts = preg_split('/\s+/', trim((string) $emp['full_name'])) ?: [];
                $initials = strtoupper(substr($parts[0] ?? 'E', 0, 1) . substr($parts[count($parts) - 1] ?? 'M', 0, 1));
                $editPayload = json_encode([
                    'id' => (int) $emp['id'],
                    'full_name' => (string) $emp['full_name'],
                    'email' => (string) $emp['email'],
                    'phone' => (string) $emp['phone'],
                    'job_title' => (string) $emp['job_title'],
                    'department' => (string) $emp['department'],
                    'location' => (string) $emp['location'],
                    'employment_status' => (string) $emp['employment_status'],
                    'start_date' => (string) $emp['start_date'],
                    'avatar_url' => $safeAvatar,
                ], JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_AMP | JSON_HEX_QUOT);
              ?>
                <tr>
                  <td>
                    <div class="d-flex align-items-center gap-3">
                      <?php if ($safeAvatar !== ''): ?>
                        <img src="<?= htmlspecialchars($safeAvatar, ENT_QUOTES, 'UTF-8') ?>" alt="<?= htmlspecialchars($emp['full_name'], ENT_QUOTES, 'UTF-8') ?>" width="40" height="40" class="rounded-circle object-fit-cover border">
                      <?php else: ?>
                        <span class="d-inline-flex align-items-center justify-content-center rounded-circle bg-primary-subtle text-primary fw-semibold border" style="width:40px;height:40px;font-size:0.85rem;">
                          <?= htmlspecialchars($initials, ENT_QUOTES, 'UTF-8') ?>
                        </span>
                      <?php endif; ?>
                      <div>
                        <div class="fw-semibold"><?= htmlspecialchars($emp['full_name'], ENT_QUOTES, 'UTF-8') ?></div>
                        <div class="small text-muted font-monospace"><?= htmlspecialchars($emp['employee_code'], ENT_QUOTES, 'UTF-8') ?></div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div><?= htmlspecialchars($emp['job_title'], ENT_QUOTES, 'UTF-8') ?></div>
                    <div class="small text-muted"><?= htmlspecialchars($emp['department'], ENT_QUOTES, 'UTF-8') ?></div>
                  </td>
                  <td><?= htmlspecialchars($emp['location'], ENT_QUOTES, 'UTF-8') ?></td>
                  <td>
                    <div><?= htmlspecialchars($emp['email'], ENT_QUOTES, 'UTF-8') ?></div>
                    <div class="small text-muted"><?= htmlspecialchars($emp['phone'], ENT_QUOTES, 'UTF-8') ?></div>
                  </td>
                  <td><?= htmlspecialchars($emp['employment_status'], ENT_QUOTES, 'UTF-8') ?></td>
                  <td class="text-end">
                    <button type="button" class="btn btn-outline-primary btn-sm edit-employee-btn" data-employee="<?= htmlspecialchars((string) $editPayload, ENT_QUOTES, 'UTF-8') ?>">
                      Edit / Photo
                    </button>
                  </td>
                </tr>
              <?php endforeach; ?>
            <?php endif; ?>
          </tbody>
        </table>
      </div>
    </div>
  </main>

  <div class="modal fade" id="employeeModal" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog modal-lg">
      <form class="modal-content" method="post" action="index.php" id="employeeForm">
        <input type="hidden" name="action" id="formAction" value="create">
        <input type="hidden" name="id" id="formEmployeeId" value="">
        <input type="hidden" name="avatar_url" id="avatarUrlInput" value="">
        <div class="modal-header">
          <h5 class="modal-title" id="employeeModalTitle">Add Employee</h5>
          <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
        </div>
        <div class="modal-body row g-3">
          <div class="col-12">
            <div class="p-3 bg-light border rounded-3">
              <div class="d-flex flex-wrap align-items-center justify-content-between gap-3">
                <div class="d-flex align-items-center gap-3">
                  <img id="avatarPreviewImg" src="" alt="Preview" width="64" height="64" class="rounded-circle object-fit-cover border d-none">
                  <span id="avatarPreviewInitials" class="d-inline-flex align-items-center justify-content-center rounded-circle bg-primary-subtle text-primary fw-bold border" style="width:64px;height:64px;">EM</span>
                  <div>
                    <div class="fw-semibold small">Employee Profile Photo</div>
                    <div class="text-muted small">Take a live selfie or upload an image file.</div>
                  </div>
                </div>
                <div class="d-flex flex-wrap gap-2">
                  <button type="button" class="btn btn-primary btn-sm" id="startCameraBtn">Take Selfie</button>
                  <label class="btn btn-outline-secondary btn-sm mb-0" for="photoFileInput">Upload Photo</label>
                  <input type="file" id="photoFileInput" accept="image/jpeg,image/png,image/webp" class="d-none">
                  <button type="button" class="btn btn-outline-danger btn-sm d-none" id="removePhotoBtn">Remove</button>
                </div>
              </div>
              <div id="cameraBox" class="mt-3 pt-3 border-top d-none">
                <div class="d-flex flex-wrap align-items-center gap-3">
                  <video id="selfieVideo" autoplay playsinline muted class="rounded border bg-dark" style="width:160px;height:160px;object-fit:cover;transform:scaleX(-1);"></video>
                  <div class="d-flex flex-column gap-2">
                    <span class="small text-muted">Center your face and capture your profile selfie.</span>
                    <div class="d-flex gap-2">
                      <button type="button" class="btn btn-success btn-sm" id="captureSelfieBtn">Capture Selfie</button>
                      <button type="button" class="btn btn-outline-secondary btn-sm" id="stopCameraBtn">Close Camera</button>
                    </div>
                  </div>
                </div>
              </div>
              <div id="cameraError" class="text-danger small mt-2 d-none"></div>
            </div>
          </div>

          <div class="col-12"><label class="form-label">Full Name</label><input name="full_name" id="fieldFullName" class="form-control" required></div>
          <div class="col-md-6"><label class="form-label">Email</label><input type="email" name="email" id="fieldEmail" class="form-control" required></div>
          <div class="col-md-6"><label class="form-label">Phone</label><input name="phone" id="fieldPhone" class="form-control" required></div>
          <div class="col-md-6"><label class="form-label">Job Title</label><input name="job_title" id="fieldJobTitle" class="form-control" required></div>
          <div class="col-md-6"><label class="form-label">Department</label><select name="department" id="fieldDepartment" class="form-select"><option>Engineering</option><option>Product</option><option>Design</option><option>Operations</option><option>People</option><option>Finance</option></select></div>
          <div class="col-md-4"><label class="form-label">Status</label><select name="employment_status" id="fieldStatus" class="form-select"><option>Active</option><option>Remote</option><option>On Leave</option></select></div>
          <div class="col-md-4"><label class="form-label">Location</label><input name="location" id="fieldLocation" class="form-control" required></div>
          <div class="col-md-4"><label class="form-label">Start Date</label><input type="date" name="start_date" id="fieldStartDate" class="form-control" required></div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancel</button>
          <button type="submit" class="btn btn-primary" id="saveEmployeeBtn">Save Employee</button>
        </div>
      </form>
    </div>
  </div>

  <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>
  <script>
    (function () {
      const modalEl = document.getElementById('employeeModal');
      const modal = new bootstrap.Modal(modalEl);
      const videoEl = document.getElementById('selfieVideo');
      const cameraBox = document.getElementById('cameraBox');
      const cameraError = document.getElementById('cameraError');
      const avatarInput = document.getElementById('avatarUrlInput');
      const previewImg = document.getElementById('avatarPreviewImg');
      const previewInitials = document.getElementById('avatarPreviewInitials');
      const removePhotoBtn = document.getElementById('removePhotoBtn');
      let mediaStream = null;

      function stopCamera() {
        if (mediaStream) {
          mediaStream.getTracks().forEach((t) => t.stop());
          mediaStream = null;
        }
        videoEl.srcObject = null;
        cameraBox.classList.add('d-none');
      }

      function setAvatarPreview(url, fullName) {
        avatarInput.value = url || '';
        const parts = (fullName || 'EM').trim().split(/\s+/).filter(Boolean);
        const initials = parts.length > 1
          ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
          : (parts[0] || 'EM').slice(0, 2).toUpperCase();
        previewInitials.textContent = initials;
        if (url) {
          previewImg.src = url;
          previewImg.classList.remove('d-none');
          previewInitials.classList.add('d-none');
          removePhotoBtn.classList.remove('d-none');
        } else {
          previewImg.src = '';
          previewImg.classList.add('d-none');
          previewInitials.classList.remove('d-none');
          removePhotoBtn.classList.add('d-none');
        }
      }

      function cropSquareToDataUrl(source, width, height, mirror) {
        const size = 360;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const side = Math.min(width, height);
        const sx = (width - side) / 2;
        const sy = (height - side) / 2;
        ctx.save();
        if (mirror) {
          ctx.translate(size, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(source, sx, sy, side, side, 0, 0, size, size);
        ctx.restore();
        return canvas.toDataURL('image/jpeg', 0.85);
      }

      document.getElementById('openAddModalBtn').addEventListener('click', () => {
        stopCamera();
        cameraError.classList.add('d-none');
        document.getElementById('employeeModalTitle').textContent = 'Add Employee';
        document.getElementById('formAction').value = 'create';
        document.getElementById('formEmployeeId').value = '';
        document.getElementById('employeeForm').reset();
        document.getElementById('fieldStartDate').value = new Date().toISOString().slice(0, 10);
        setAvatarPreview('', 'New Employee');
        modal.show();
      });

      document.querySelectorAll('.edit-employee-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          stopCamera();
          cameraError.classList.add('d-none');
          const emp = JSON.parse(btn.getAttribute('data-employee') || '{}');
          document.getElementById('employeeModalTitle').textContent = 'Edit ' + (emp.full_name || 'Employee');
          document.getElementById('formAction').value = 'update';
          document.getElementById('formEmployeeId').value = emp.id || '';
          document.getElementById('fieldFullName').value = emp.full_name || '';
          document.getElementById('fieldEmail').value = emp.email || '';
          document.getElementById('fieldPhone').value = emp.phone || '';
          document.getElementById('fieldJobTitle').value = emp.job_title || '';
          document.getElementById('fieldDepartment').value = emp.department || 'Engineering';
          document.getElementById('fieldStatus').value = emp.employment_status || 'Active';
          document.getElementById('fieldLocation').value = emp.location || '';
          document.getElementById('fieldStartDate').value = emp.start_date || '';
          setAvatarPreview(emp.avatar_url || '', emp.full_name || 'Employee');
          modal.show();
        });
      });

      document.getElementById('startCameraBtn').addEventListener('click', async () => {
        cameraError.classList.add('d-none');
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          cameraError.textContent = 'Camera not supported in this browser. Use Upload Photo instead.';
          cameraError.classList.remove('d-none');
          return;
        }
        try {
          mediaStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 640 } },
            audio: false,
          });
          videoEl.srcObject = mediaStream;
          cameraBox.classList.remove('d-none');
        } catch (err) {
          cameraError.textContent = 'Unable to access camera. Allow camera permission or upload a photo.';
          cameraError.classList.remove('d-none');
          stopCamera();
        }
      });

      document.getElementById('captureSelfieBtn').addEventListener('click', () => {
        if (!videoEl.videoWidth || !videoEl.videoHeight) return;
        const dataUrl = cropSquareToDataUrl(videoEl, videoEl.videoWidth, videoEl.videoHeight, true);
        setAvatarPreview(dataUrl, document.getElementById('fieldFullName').value);
        stopCamera();
      });

      document.getElementById('stopCameraBtn').addEventListener('click', stopCamera);
      removePhotoBtn.addEventListener('click', () => {
        setAvatarPreview('', document.getElementById('fieldFullName').value);
      });

      document.getElementById('photoFileInput').addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = () => {
            const dataUrl = cropSquareToDataUrl(img, img.width, img.height, false);
            setAvatarPreview(dataUrl, document.getElementById('fieldFullName').value);
          };
          img.src = String(reader.result || '');
        };
        reader.readAsDataURL(file);
        e.target.value = '';
      });

      modalEl.addEventListener('hidden.bs.modal', stopCamera);
    })();
  </script>
</body>
</html>
`,
  },
];
