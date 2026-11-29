from unittest import mock

from django.test import SimpleTestCase, TestCase

from commerce.delivery import _LEGACY_GEOCODING, _address_attempts, geocode, quote_delivery
from core.models import StoreSetting


class AddressAttemptsTests(SimpleTestCase):
    def test_removes_kecamatan_kelurahan_rt_rw_and_nomor(self):
        attempts = _address_attempts("Jl. Sudirman No. 12, RT 03/RW 05, Kel. Cinta Raja, Kec. Sail, Pekanbaru")
        self.assertEqual(attempts[0], "Jalan Sudirman 12, Cinta Raja, Sail, Pekanbaru")
        self.assertIn("Jalan Sudirman, Cinta Raja, Sail, Pekanbaru", attempts)
        self.assertIn("Sail, Pekanbaru", attempts)
        self.assertLessEqual(len(attempts), 4)

    def test_jl_without_space_still_gets_a_space(self):
        attempts = _address_attempts("Jl.Sudirman 12, Kel. Cinta Raja, Pekanbaru")
        self.assertEqual(attempts[0], "Jalan Sudirman 12, Cinta Raja, Pekanbaru")

    def test_real_newlines_split_like_commas(self):
        attempts = _address_attempts("Jalan Kaharuddin Nasution 5\nKel. Maharatu\nKec. Marpoyan Damai\nPekanbaru")
        self.assertEqual(attempts[0], "Jalan Kaharuddin Nasution 5, Maharatu, Marpoyan Damai, Pekanbaru")

    def test_never_falls_back_to_the_city_alone(self):
        attempts = _address_attempts("Jalan Kelapa Gading 7, Pekanbaru")
        self.assertEqual(attempts, ["Jalan Kelapa Gading 7, Pekanbaru", "Jalan Kelapa Gading, Pekanbaru"])

    def test_empty_address_has_no_attempts(self):
        self.assertEqual(_address_attempts(""), [])
        self.assertEqual(_address_attempts(None), [])


class GeocodeFallbackTests(SimpleTestCase):
    def test_retries_with_less_specific_query_and_caches_the_hit(self):
        with mock.patch("commerce.delivery.cache") as fake_cache, \
                mock.patch("commerce.delivery._lookup", side_effect=[None, (0.5, 101.4)]) as lookup:
            fake_cache.get.return_value = None
            point = geocode("Jl. Sudirman No. 12, Kel. Cinta Raja, Kec. Sail, Pekanbaru")
        self.assertEqual(point, (0.5, 101.4))
        self.assertEqual(lookup.call_args_list[0].args[0], "Jalan Sudirman 12, Cinta Raja, Sail, Pekanbaru")
        self.assertEqual(lookup.call_args_list[1].args[0], "Jalan Sudirman, Cinta Raja, Sail, Pekanbaru")
        fake_cache.set.assert_called_once()

    def test_not_found_is_cached_briefly(self):
        with mock.patch("commerce.delivery.cache") as fake_cache, \
                mock.patch("commerce.delivery._lookup", return_value=None):
            fake_cache.get.return_value = None
            self.assertIsNone(geocode("Jalan Tidak Ada 99, Pekanbaru"))
        self.assertEqual(fake_cache.set.call_args.args[1], "__NOT_FOUND__")
        self.assertEqual(fake_cache.set.call_args.args[2], 60 * 60)


class OriginKeepsLegacySearchTests(SimpleTestCase):
    def test_legacy_mode_searches_exactly_like_before_and_keeps_the_old_cache_key(self):
        token = _LEGACY_GEOCODING.set(True)
        try:
            with mock.patch("commerce.delivery.cache") as fake_cache, \
                    mock.patch("commerce.delivery._lookup", return_value=(0.5, 101.4)) as lookup:
                fake_cache.get.return_value = None
                geocode("Jl. Sudirman No. 12, Kel. Cinta Raja, Kec. Sail, Pekanbaru")
        finally:
            _LEGACY_GEOCODING.reset(token)
        self.assertEqual(lookup.call_args_list[0].args[0], "Jl. Sudirman No. 12, Kel. Cinta Raja, Kec. Sail, Pekanbaru")
        cache_key = fake_cache.get.call_args.args[0]
        self.assertTrue(cache_key.startswith("geocode:"))
        self.assertFalse(cache_key.startswith("geocode:v2:"))


class QuoteDeliveryOriginModeTests(TestCase):
    def test_origin_uses_legacy_search_and_buyer_address_uses_new_search(self):
        StoreSetting.objects.create(key="delivery_settings", value={"origin_address": "Jalan Koperasi 1, Pekanbaru"})
        modes = []

        def fake_geocode(address):
            modes.append((address, _LEGACY_GEOCODING.get()))
            return (0.5, 101.4)

        with mock.patch("commerce.delivery.geocode", side_effect=fake_geocode):
            quote_delivery("Jl. Tujuan No. 1, Pekanbaru")
        self.assertEqual(modes, [("Jalan Koperasi 1, Pekanbaru", True), ("Jl. Tujuan No. 1, Pekanbaru", False)])
        self.assertFalse(_LEGACY_GEOCODING.get())
