from unittest import mock

from django.test import SimpleTestCase

from commerce.delivery import _address_attempts, geocode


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
