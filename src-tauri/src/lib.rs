use serde::Serialize;
use std::collections::HashSet;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::UNIX_EPOCH;

struct LaunchPdfState {
    files: Vec<PathBuf>,
}

struct AllowedFoldersState {
    roots: Mutex<HashSet<PathBuf>>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct LaunchPdfEntry {
    id: usize,
    file_name: String,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct LocalPdfFileEntry {
    name: String,
    path: String,
    relative_path: String,
    size_bytes: u64,
    last_modified_ms: u64,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct LocalFolderNode {
    name: String,
    path: String,
    relative_path: String,
    files: Vec<LocalPdfFileEntry>,
    subfolders: Vec<LocalFolderNode>,
    total_pdf_count: usize,
}

fn is_pdf_path(path: &Path) -> bool {
    path.extension()
        .and_then(|ext| ext.to_str())
        .map(|ext| ext.eq_ignore_ascii_case("pdf"))
        .unwrap_or(false)
}

fn normalize_display_path(path: &Path) -> String {
    let raw = path.to_string_lossy();
    if let Some(stripped) = raw.strip_prefix(r"\\?\") {
        if let Some(unc) = stripped.strip_prefix(r"UNC\") {
            format!(r"\\{unc}")
        } else {
            stripped.to_string()
        }
    } else {
        raw.into_owned()
    }
}

fn is_ignored_entry_name(name: &str) -> bool {
    if name.starts_with('.') {
        return true;
    }
    matches!(
        name.to_ascii_lowercase().as_str(),
        "$recycle.bin" | "system volume information" | "node_modules" | "$winreagent" | "recovery"
    )
}

fn collect_launch_pdfs() -> Vec<PathBuf> {
    let mut results = Vec::new();
    for arg in std::env::args_os().skip(1) {
        let arg_str = arg.to_string_lossy();
        if arg_str.starts_with('-') {
            continue;
        }
        let candidate = PathBuf::from(&arg);
        if is_pdf_path(&candidate) {
            if let Ok(canonical) = std::fs::canonicalize(&candidate) {
                if canonical.is_file() && is_pdf_path(&canonical) && !results.contains(&canonical) {
                    results.push(canonical);
                }
            }
        }
    }
    results
}

fn scan_dir_recursive(
    dir: &Path,
    relative_prefix: &str,
    include_empty_folders: bool,
    visited: &mut HashSet<PathBuf>,
) -> Result<LocalFolderNode, String> {
    let canonical_dir = std::fs::canonicalize(dir)
        .map_err(|err| format!("Impossible d'accéder au dossier : {err}"))?;

    if !visited.insert(canonical_dir.clone()) {
        return Ok(LocalFolderNode {
            name: dir
                .file_name()
                .map(|n| n.to_string_lossy().into_owned())
                .unwrap_or_else(|| normalize_display_path(dir)),
            path: normalize_display_path(&canonical_dir),
            relative_path: relative_prefix.to_string(),
            files: Vec::new(),
            subfolders: Vec::new(),
            total_pdf_count: 0,
        });
    }

    let mut files = Vec::new();
    let mut subfolders = Vec::new();

    let entries = std::fs::read_dir(&canonical_dir)
        .map_err(|err| format!("Impossible de lire le contenu du dossier : {err}"))?;

    for entry in entries.flatten() {
        let Ok(file_type) = entry.file_type() else {
            continue;
        };
        if file_type.is_symlink() {
            continue;
        }
        let entry_name = entry.file_name().to_string_lossy().into_owned();
        if is_ignored_entry_name(&entry_name) {
            continue;
        }
        let entry_path = entry.path();
        let next_relative = if relative_prefix.is_empty() {
            entry_name.clone()
        } else {
            format!("{relative_prefix}/{entry_name}")
        };

        if file_type.is_dir() {
            if let Ok(child_node) = scan_dir_recursive(
                &entry_path,
                &next_relative,
                include_empty_folders,
                visited,
            ) {
                if include_empty_folders || child_node.total_pdf_count > 0 {
                    subfolders.push(child_node);
                }
            }
        } else if file_type.is_file() && is_pdf_path(&entry_path) {
            if let Ok(meta) = entry.metadata() {
                let last_modified_ms = meta
                    .modified()
                    .ok()
                    .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                    .map(|d| d.as_millis() as u64)
                    .unwrap_or(0);
                let canonical_file =
                    std::fs::canonicalize(&entry_path).unwrap_or(entry_path);
                files.push(LocalPdfFileEntry {
                    name: entry_name,
                    path: normalize_display_path(&canonical_file),
                    relative_path: next_relative,
                    size_bytes: meta.len(),
                    last_modified_ms,
                });
            }
        }
    }

    files.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    subfolders.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));

    let total_pdf_count =
        files.len() + subfolders.iter().map(|sub| sub.total_pdf_count).sum::<usize>();

    let folder_name = canonical_dir
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .filter(|n| !n.is_empty())
        .unwrap_or_else(|| normalize_display_path(&canonical_dir));

    Ok(LocalFolderNode {
        name: folder_name,
        path: normalize_display_path(&canonical_dir),
        relative_path: relative_prefix.to_string(),
        files,
        subfolders,
        total_pdf_count,
    })
}

#[tauri::command]
fn get_launch_pdfs(state: tauri::State<'_, LaunchPdfState>) -> Vec<LaunchPdfEntry> {
    state
        .files
        .iter()
        .enumerate()
        .filter_map(|(id, path)| {
            path.file_name().map(|name| LaunchPdfEntry {
                id,
                file_name: name.to_string_lossy().into_owned(),
            })
        })
        .collect()
}

#[tauri::command]
fn read_launch_pdf(
    id: usize,
    state: tauri::State<'_, LaunchPdfState>,
) -> Result<tauri::ipc::Response, String> {
    let path = state
        .files
        .get(id)
        .ok_or_else(|| format!("Document de lancement introuvable (id={id})"))?;

    let bytes = std::fs::read(path)
        .map_err(|err| format!("Impossible de lire le fichier PDF : {err}"))?;

    Ok(tauri::ipc::Response::new(bytes))
}

#[tauri::command]
fn scan_local_folder(
    root_path: String,
    include_empty_folders: Option<bool>,
    state: tauri::State<'_, AllowedFoldersState>,
) -> Result<LocalFolderNode, String> {
    let trimmed = root_path.trim();
    if trimmed.is_empty() {
        return Err("Chemin de dossier vide.".to_string());
    }
    let root = PathBuf::from(trimmed);
    let canonical_root = std::fs::canonicalize(&root)
        .map_err(|err| format!("Dossier introuvable sur le disque : {err}"))?;
    if !canonical_root.is_dir() {
        return Err("Le chemin sélectionné n'est pas un dossier valide.".to_string());
    }

    if let Ok(mut guard) = state.roots.lock() {
        guard.insert(canonical_root.clone());
    }

    let mut visited = HashSet::new();
    scan_dir_recursive(
        &canonical_root,
        "",
        include_empty_folders.unwrap_or(false),
        &mut visited,
    )
}

#[tauri::command]
fn read_local_pdf_bytes(
    file_path: String,
    allowed_state: tauri::State<'_, AllowedFoldersState>,
    launch_state: tauri::State<'_, LaunchPdfState>,
) -> Result<tauri::ipc::Response, String> {
    let trimmed = file_path.trim();
    if trimmed.is_empty() {
        return Err("Chemin de fichier PDF vide.".to_string());
    }

    let candidate = PathBuf::from(trimmed);
    if !is_pdf_path(&candidate) {
        return Err("Seuls les fichiers PDF (.pdf) peuvent être ouverts.".to_string());
    }

    let canonical = std::fs::canonicalize(&candidate).map_err(|_| {
        "Fichier PDF introuvable sur le disque (déplacé, renommé ou supprimé).".to_string()
    })?;

    if !canonical.is_file() || !is_pdf_path(&canonical) {
        return Err("Le chemin cible n'est pas un fichier PDF valide.".to_string());
    }

    let is_in_allowed_folder = allowed_state
        .roots
        .lock()
        .map(|roots| roots.iter().any(|root| canonical.starts_with(root)))
        .unwrap_or(false);
    let is_launch_pdf = launch_state.files.contains(&canonical);

    if !is_in_allowed_folder && !is_launch_pdf {
        return Err(
            "Accès refusé : ce fichier n'appartient à aucun dossier lié dans HolyRead."
                .to_string(),
        );
    }

    let bytes = std::fs::read(&canonical)
        .map_err(|err| format!("Impossible de lire le fichier PDF : {err}"))?;

    Ok(tauri::ipc::Response::new(bytes))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let launch_pdfs = collect_launch_pdfs();

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(LaunchPdfState { files: launch_pdfs })
        .manage(AllowedFoldersState {
            roots: Mutex::new(HashSet::new()),
        })
        .invoke_handler(tauri::generate_handler![
            get_launch_pdfs,
            read_launch_pdf,
            scan_local_folder,
            read_local_pdf_bytes
        ])
        .run(tauri::generate_context!())
        .expect("Erreur lors du démarrage de HolyRead");
}
