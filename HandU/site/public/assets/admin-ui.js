/* Small progressive enhancements for the back office. Forms still submit and
   the photo/icon fields still work without this file; this only adds previews
   and the visual icon browser. */
(function () {
  'use strict';
  document.documentElement.classList.add('has-admin-ui');

  // Show the actual picture before it is uploaded, and update the main preview
  // when somebody chooses a photograph already in the library.
  document.querySelectorAll('[data-photo-editor]').forEach(function (editor) {
    var stage = editor.querySelector('[data-photo-stage]');
    var preview = stage && stage.querySelector('[data-photo-preview]');
    var placeholder = stage && stage.querySelector('[data-photo-placeholder]');
    var caption = stage && stage.querySelector('[data-photo-caption]');
    var upload = editor.querySelector('[data-photo-upload]');
    var fileName = editor.querySelector('[data-photo-filename]');

    function showPhoto(src, alt, label) {
      if (!stage || !preview) return;
      if (src) {
        preview.src = src;
        preview.alt = alt || label || 'Selected photo';
        stage.classList.add('has-image');
      } else {
        preview.removeAttribute('src');
        preview.alt = '';
        stage.classList.remove('has-image');
      }
      if (placeholder) placeholder.hidden = Boolean(src);
      if (caption) caption.textContent = label || (src ? 'Photo preview' : 'No photo selected');
    }

    editor.querySelectorAll('[data-photo-option]').forEach(function (choice) {
      choice.addEventListener('change', function () {
        if (!choice.checked) return;
        // Selecting a library image cancels an upload that would otherwise
        // silently replace it when the form is saved.
        if (upload) upload.value = '';
        if (fileName) fileName.textContent = 'Choose a new photo, or use one from the library.';
        showPhoto(choice.dataset.previewSrc || '', choice.dataset.previewAlt || '', choice.dataset.previewLabel || '');
      });
    });

    if (upload) {
      upload.addEventListener('change', function () {
        var file = upload.files && upload.files[0];
        if (!file) {
          var selected = editor.querySelector('[data-photo-option]:checked');
          if (selected) {
            showPhoto(selected.dataset.previewSrc || '', selected.dataset.previewAlt || '', selected.dataset.previewLabel || '');
          }
          if (fileName) fileName.textContent = 'Choose a new photo, or use one from the library.';
          return;
        }
        if (!file.type || file.type.indexOf('image/') !== 0) {
          upload.value = '';
          if (fileName) fileName.textContent = 'Choose an image file to preview.';
          return;
        }
        var reader = new FileReader();
        reader.onload = function () {
          showPhoto(String(reader.result || ''), file.name, file.name);
        };
        reader.readAsDataURL(file);
        if (fileName) fileName.textContent = 'New photo: ' + file.name + ' — it will be saved with this form.';
      });
    }

    var selected = editor.querySelector('[data-photo-option]:checked');
    if (selected && (!upload || !upload.files || !upload.files.length)) {
      showPhoto(selected.dataset.previewSrc || '', selected.dataset.previewAlt || '', selected.dataset.previewLabel || '');
    }
  });

  // One inclusion row begins ready in the form. More can be added without a
  // round trip; removed rows simply do not submit.
  var includeSerial = 0;
  var iconChoices = [];
  document.querySelectorAll('[data-include-list]').forEach(function (list) {
    var form = list.closest('form');
    var addButton = form && form.querySelector('[data-add-include]');
    var template = form && form.querySelector('template[data-include-template]');
    if (!addButton || !template) return;
    addButton.addEventListener('click', function () {
      var fragment = template.content.cloneNode(true);
      var row = fragment.querySelector('[data-include-row]');
      var select = row && row.querySelector('[data-icon-select]');
      var selectLabel = row && row.querySelector('[data-icon-select-label]');
      if (select) {
        var id = 'package-include-icon-new-' + (++includeSerial);
        select.id = id;
        if (selectLabel) selectLabel.htmlFor = id;
      }
      list.appendChild(fragment);
      var added = list.lastElementChild;
      updateIcon(added && added.querySelector('[data-icon-picker]'));
      var label = added && added.querySelector('[data-include-label]');
      if (label) label.focus();
    });
  });
  document.addEventListener('click', function (event) {
    var removeButton = event.target.closest('[data-remove-include]');
    if (!removeButton) return;
    var row = removeButton.closest('[data-include-row]');
    if (row) row.remove();
  });

  // Icon values are still ordinary form values, but nobody needs to memorise
  // them: the select has human-readable labels and the dialog offers previews.
  var iconDialog = document.getElementById('a-icon-dialog');
  if (!iconDialog || typeof iconDialog.showModal !== 'function') return;
  document.documentElement.classList.add('has-icon-dialog');
  var iconSearch = iconDialog.querySelector('[data-icon-search]');
  var iconEmpty = iconDialog.querySelector('[data-icon-empty]');
  iconChoices = Array.prototype.slice.call(iconDialog.querySelectorAll('[data-icon-choice]'));
  var activePicker = null;

  function updateIcon(picker) {
    if (!picker) return;
    var select = picker.querySelector('[data-icon-select]');
    var glyph = picker.querySelector('[data-icon-glyph]');
    var label = picker.querySelector('[data-icon-label]');
    if (!select) return;
    var choice = iconChoices.find(function (item) { return item.dataset.iconName === select.value; });
    var svg = choice && choice.querySelector('svg');
    if (glyph) {
      glyph.replaceChildren();
      if (svg) glyph.appendChild(svg.cloneNode(true));
    }
    if (label) {
      label.textContent = select.selectedOptions.length ? select.selectedOptions[0].textContent : 'Choose a symbol';
    }
    iconChoices.forEach(function (item) {
      item.setAttribute('aria-pressed', item.dataset.iconName === select.value ? 'true' : 'false');
    });
  }

  document.querySelectorAll('[data-icon-picker]').forEach(updateIcon);
  document.addEventListener('change', function (event) {
    if (event.target.matches('[data-icon-select]')) {
      updateIcon(event.target.closest('[data-icon-picker]'));
    }
  });

  function filterIcons() {
    var query = iconSearch ? iconSearch.value.trim().toLowerCase() : '';
    var shown = 0;
    iconChoices.forEach(function (item) {
      var text = (item.dataset.iconLabel + ' ' + item.dataset.iconName).toLowerCase();
      var match = !query || text.indexOf(query) !== -1;
      item.hidden = !match;
      if (match) shown++;
    });
    if (iconEmpty) iconEmpty.hidden = shown !== 0;
  }

  document.addEventListener('click', function (event) {
    var button = event.target.closest('[data-icon-browse]');
    if (!button) return;
    activePicker = button.closest('[data-icon-picker]');
    if (iconSearch) {
      iconSearch.value = '';
      filterIcons();
    }
    updateIcon(activePicker);
    iconDialog.showModal();
    if (iconSearch) iconSearch.focus();
  });
  if (iconSearch) iconSearch.addEventListener('input', filterIcons);
  iconDialog.querySelectorAll('[data-icon-close]').forEach(function (button) {
    button.addEventListener('click', function () { iconDialog.close(); });
  });
  iconDialog.addEventListener('click', function (event) {
    if (event.target === iconDialog) iconDialog.close();
    var choice = event.target.closest('[data-icon-choice]');
    if (!choice || !activePicker) return;
    var select = activePicker.querySelector('[data-icon-select]');
    if (!select) return;
    select.value = choice.dataset.iconName;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    iconDialog.close();
  });

  // A calendar chip points at its date card. Open that card after following the
  // anchor, so the same control works as a jump link and a reveal action.
  function openTargetDate() {
    if (!window.location.hash || window.location.hash.indexOf('#d-') !== 0) return;
    var target = document.getElementById(window.location.hash.slice(1));
    if (target && target.matches('details[data-date-card], details[data-open-on-hash]')) target.open = true;
  }
  window.addEventListener('hashchange', openTargetDate);
  openTargetDate();
})();
