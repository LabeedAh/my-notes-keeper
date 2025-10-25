// My Notes Keeper - popup.js (Edit, Save, Copy, Delete, Clear All, Export/Import, Toasts)
const $ = (s) => document.querySelector(s);
const notesList = $('#notesList');
const noteInput = $('#noteInput');
const addBtn = $('#addBtn');
const clearAllBtn = $('#clearAll');
const exportBtn = $('#exportBtn');
const importFile = $('#importFile');
const toast = $('#toast');

function showToast(text){
  toast.textContent = text;
  toast.classList.add('show');
  setTimeout(()=> toast.classList.remove('show'), 1500);
}

// Helpers for storage
function getNotes(cb){
  chrome.storage.local.get({notes:[]}, (res) => cb(res.notes || []));
}

function setNotes(notes, cb){
  chrome.storage.local.set({notes: notes}, () => { if(cb) cb(); });
}

// Render notes list
function renderNotes(){
  getNotes((notes) => {
    notesList.innerHTML = '';
    if(!notes.length){
      const li = document.createElement('li');
      li.textContent = 'No notes yet — add your first note!';
      li.style.color = '#9ca3af';
      notesList.appendChild(li);
      return;
    }
    notes.forEach(n => {
      const li = document.createElement('li');

      const txtDiv = document.createElement('div');
      txtDiv.className = 'noteText';
      txtDiv.textContent = n.text;

      const actions = document.createElement('div');
      actions.className = 'noteActions';

      // Copy button (text button)
      const copyBtn = document.createElement('button');
      copyBtn.className = 'smallBtn';
      copyBtn.textContent = 'Copy';
      copyBtn.addEventListener('click', async () => {
        try{
          await navigator.clipboard.writeText(n.text);
          showToast('Copied!');
        }catch(e){
          // fallback
          const ta = document.createElement('textarea');
          ta.value = n.text;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
          showToast('Copied!');
        }
      });

      // Edit button (text)
      const editBtn = document.createElement('button');
      editBtn.className = 'smallBtn';
      editBtn.textContent = 'Edit';
      editBtn.addEventListener('click', () => startEdit(n.id));

      // Delete button
      const delBtn = document.createElement('button');
      delBtn.className = 'smallBtn';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', () => {
        if(!confirm('Delete this note?')) return;
        deleteNote(n.id);
      });

      actions.appendChild(copyBtn);
      actions.appendChild(editBtn);
      actions.appendChild(delBtn);

      li.appendChild(txtDiv);
      li.appendChild(actions);
      notesList.appendChild(li);
    });
  });
}

// Add note
addBtn.addEventListener('click', () => {
  const text = noteInput.value.trim();
  if(!text) return showToast('Write a note first');
  getNotes((notes) => {
    notes.unshift({id: Date.now(), text});
    setNotes(notes, () => {
      noteInput.value = '';
      renderNotes();
      showToast('Note saved!');
    });
  });
});

// Delete note
function deleteNote(id){
  getNotes((notes) => {
    const filtered = notes.filter(n => n.id !== id);
    setNotes(filtered, renderNotes);
  });
}

// Start editing a note: render edit UI inside list
function startEdit(id){
  getNotes((notes) => {
    const idx = notes.findIndex(n => n.id === id);
    if(idx === -1) return;
    // build edit UI
    const li = notesList.children[idx];
    li.innerHTML = '';
    const editWrap = document.createElement('div');
    editWrap.className = 'note-edit';
    const ta = document.createElement('textarea');
    ta.value = notes[idx].text;
    const saveBtn = document.createElement('button');
    saveBtn.className = 'saveBtn';
    saveBtn.textContent = 'Save';
    saveBtn.addEventListener('click', () => {
      const newText = ta.value.trim();
      if(!newText) return showToast('Note cannot be empty');
      notes[idx].text = newText;
      setNotes(notes, () => {
        renderNotes();
        showToast('Note saved!');
      });
    });
    editWrap.appendChild(ta);
    editWrap.appendChild(saveBtn);
    li.appendChild(editWrap);
  });
}

// Clear all
clearAllBtn.addEventListener('click', () => {
  if(!confirm('Clear all notes?')) return;
  setNotes([], () => {
    renderNotes();
    showToast('All notes cleared');
  });
});

// Export notes to .txt
exportBtn.addEventListener('click', () => {
  getNotes((notes) => {
    if(!notes.length) return showToast('No notes to export');
    const text = notes.map(n => n.text).join('\\n\\n---\\n\\n');
    const blob = new Blob([text], {type: 'text/plain'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'my-notes-keeper-export.txt';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported');
  });
});

// Import notes from .txt
importFile.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    const text = ev.target.result;
    const parts = text.split(/\\n\\n---\\n\\n|\\r?\\n\\r?\\n/).map(s => s.trim()).filter(Boolean);
    const newNotes = parts.map(p => ({id: Date.now() + Math.random(), text: p}));
    getNotes((existing) => {
      const merged = newNotes.concat(existing);
      setNotes(merged, () => {
        renderNotes();
        importFile.value = '';
        showToast(newNotes.length + ' notes imported');
      });
    });
  };
  reader.readAsText(file, 'UTF-8');
});

// Initial load
renderNotes();