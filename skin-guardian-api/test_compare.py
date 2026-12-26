import unittest

import numpy as np

from compare_models import score_summary
from inference import CLASSES


class EvaluationTests(unittest.TestCase):
    def test_withheld_errors_count_toward_full_cohort(self):
        # MEL labeled NV in three views, BCC labeled MEL, NV labeled SCC,
        # and an unsupported example labeled DF.
        scores = np.eye(8)[[[5, 5, 5, 4], [4] * 4, [6] * 4, [3] * 4]]
        stats = score_summary(np.array([4, 1, 5, 8]), scores, cutoff=0.2)
        self.assertEqual(stats["n"], 3)
        self.assertEqual(stats["correct"], 0)
        self.assertEqual(stats["cancers"], 2)
        self.assertEqual(stats["misses"], 1)
        self.assertEqual(stats["false_alarms"], 1)
        self.assertEqual(stats["cancers_withheld"], 1)
        self.assertEqual(stats["displayed_misses"], 0)
        self.assertEqual(stats["unsupported_displayed"], 1)
        self.assertEqual(stats["cutoff_misses"], 0)
        self.assertEqual(stats["cutoff_false_alarms"], 1)

    def test_class_order_and_perfect_predictions(self):
        labels = np.arange(len(CLASSES))
        scores = np.repeat(np.eye(len(CLASSES))[:, None, :], 4, axis=1)
        stats = score_summary(labels, scores)
        self.assertEqual(stats["correct"], 8)
        self.assertEqual(stats["cancers"], 3)
        self.assertEqual(stats["false_alarms"], 0)
        self.assertEqual(stats["misses"], 0)
        self.assertEqual(stats["withheld"], 0)
        for code in ("BCC", "MEL", "SCC"):
            self.assertEqual(stats["classes"][code]["correct"], 1)
