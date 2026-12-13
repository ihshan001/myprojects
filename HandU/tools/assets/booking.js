/**
 * The booking form's live estimate.
 *
 * A hand-written script, not a build artefact: it never depended on lit or on
 * the router, only on the form's own controls, so it runs as-is on a
 * server-rendered page. It mirrors App\Support\Money::quote() exactly — same
 * rounding, same order of operations — and site/tests/booking.php proves the two
 * agree, so the number on screen is the number the request will be priced at.
 */
(function () {
  'use strict'

  var RATE = 92 // replaced from the form's data-rate at start-up

  /** The rounding PHP does, so half-values land the same way on both sides. */
  function round(value) {
    // PHP's round() breaks halves away from zero; JS's Math.round() breaks them
    // up, so negative values are the only case that needs care, and rates never
    // go negative. Kept explicit so the intent is on the page.
    return Math.round(value)
  }

  function money(rupees) {
    return 'LKR ' + rupees.toLocaleString('en-US')
  }

  function int(value) {
    var n = parseInt(value, 10)
    return isNaN(n) ? 0 : n
  }

  function party(form) {
    return {
      adults: int(form.querySelector('[name="adults"]').value),
      children: int(form.querySelector('[name="children"]').value),
      infants: int(form.querySelector('[name="infants"]').value),
    }
  }

  function tierExtra(form) {
    var checked = form.querySelector('[name="tier_id"]:checked')
    return checked ? int(checked.getAttribute('data-extra')) : 0
  }

  function paint(form) {
    var box = form.querySelector('[data-estimate]')
    if (!box) return

    var base = int(box.getAttribute('data-base'))
    var price = base + tierExtra(form)
    var people = party(form)

    // The age factors are the rows seeded in age_groups.
    var groups = [
      { id: 'adults', factor: 1, label: 'Adults' },
      { id: 'children', factor: 0.75, label: 'Children' },
      { id: 'infants', factor: 0.1, label: 'Infants' },
    ]

    // Same loop, same rounding, same order as Money::quote().
    var total = 0
    groups.forEach(function (group) {
      var count = people[group.id]
      if (count <= 0) return
      total += round(price * group.factor) * count
    })

    var totalBox = box.querySelector('[data-estimate-total]')
    if (totalBox) totalBox.textContent = money(total * RATE)
  }

  function start(form) {
    var box = form.querySelector('[data-estimate]')
    if (box && box.getAttribute('data-rate')) RATE = int(box.getAttribute('data-rate'))

    // Tier cards carry their extra in data-extra so the estimate need not know
    // the price list; the server writes it into the markup.
    form.addEventListener('input', function () { paint(form) })
    form.addEventListener('change', function () { paint(form) })

    // The steppers are buttons because a number input's spinners are too small
    // to hit on a phone.
    form.querySelectorAll('[data-step]').forEach(function (button) {
      button.addEventListener('click', function () {
        var input = form.querySelector('[name="' + button.getAttribute('data-for') + '"]')
        if (!input) return
        var step = int(button.getAttribute('data-step'))
        var min = int(input.getAttribute('min'))
        var max = int(input.getAttribute('max') || '99')
        var next = (int(input.value) || min) + step
        input.value = Math.min(max, Math.max(min, next))
        paint(form)
      })
    })

    paint(form)
  }

  function boot() {
    var form = document.querySelector('.screen-form')
    if (form) start(form)
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot)
  } else {
    boot()
  }
})()
