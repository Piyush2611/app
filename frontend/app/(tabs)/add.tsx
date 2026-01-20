import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Alert,
  ScrollView
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function AddItemScreen() {
  const [loading, setLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<any>(null);

  const requestCameraPermission = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Required', 'Camera permission is required to take photos.');
      return false;
    }
    return true;
  };

  const requestGalleryPermission = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Required', 'Gallery permission is required to select photos.');
      return false;
    }
    return true;
  };

  const takePhoto = async () => {
    const hasPermission = await requestCameraPermission();
    if (!hasPermission) return;

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: 'images',
      allowsEditing: true,
      aspect: [3, 4],
      quality: 0.8,
      base64: true,
    });

    if (!result.canceled && result.assets[0].base64) {
      const base64Image = `data:image/jpeg;base64,${result.assets[0].base64}`;
      setSelectedImage(base64Image);
      analyzeAndSave(base64Image);
    }
  };

  const pickImage = async () => {
    const hasPermission = await requestGalleryPermission();
    if (!hasPermission) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: 'images',
      allowsEditing: true,
      aspect: [3, 4],
      quality: 0.8,
      base64: true,
    });

    if (!result.canceled && result.assets[0].base64) {
      const base64Image = `data:image/jpeg;base64,${result.assets[0].base64}`;
      setSelectedImage(base64Image);
      analyzeAndSave(base64Image);
    }
  };

  const analyzeAndSave = async (base64Image: string) => {
    setAnalyzing(true);
    setLoading(true);

    try {
      const userId = await AsyncStorage.getItem('userId');
      if (!userId) {
        Alert.alert('Error', 'User not found');
        return;
      }

      const response = await axios.post(`${API_URL}/api/wardrobe/items`, {
        image_base64: base64Image,
        user_id: userId
      });

      if (response.data.success) {
        setAnalysisResult(response.data.item);
        Alert.alert(
          'Success!',
          `Added ${response.data.item.type} to your wardrobe`,
          [
            {
              text: 'Add Another',
              onPress: resetForm
            },
            {
              text: 'Done',
              style: 'cancel'
            }
          ]
        );
      }
    } catch (error: any) {
      console.error('Upload error:', error);
      Alert.alert('Error', error.response?.data?.detail || 'Failed to add item');
    } finally {
      setAnalyzing(false);
      setLoading(false);
    }
  };

  const resetForm = () => {
    setSelectedImage(null);
    setAnalysisResult(null);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Add Wardrobe Item</Text>
          <Text style={styles.headerSubtitle}>Take a photo or choose from gallery</Text>
        </View>

        {!selectedImage ? (
          <View style={styles.uploadSection}>
            <View style={styles.uploadPlaceholder}>
              <Ionicons name="camera-outline" size={64} color="#333" />
              <Text style={styles.uploadText}>No image selected</Text>
            </View>

            <View style={styles.buttonGroup}>
              <TouchableOpacity
                style={styles.primaryButton}
                onPress={takePhoto}
                disabled={loading}
              >
                <Ionicons name="camera" size={24} color="#fff" />
                <Text style={styles.primaryButtonText}>Take Photo</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={pickImage}
                disabled={loading}
              >
                <Ionicons name="images" size={24} color="#4a90e2" />
                <Text style={styles.secondaryButtonText}>Choose from Gallery</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={styles.previewSection}>
            <View style={styles.imagePreview}>
              <Image source={{ uri: selectedImage }} style={styles.previewImage} resizeMode="cover" />
              {analyzing && (
                <View style={styles.analyzingOverlay}>
                  <ActivityIndicator size="large" color="#4a90e2" />
                  <Text style={styles.analyzingText}>Analyzing with AI...</Text>
                </View>
              )}
            </View>

            {analysisResult && (
              <View style={styles.analysisCard}>
                <View style={styles.analysisHeader}>
                  <Ionicons name="checkmark-circle" size={24} color="#4ade80" />
                  <Text style={styles.analysisTitle}>Item Added!</Text>
                </View>

                <View style={styles.analysisList}>
                  <View style={styles.analysisItem}>
                    <Text style={styles.analysisLabel}>Type:</Text>
                    <Text style={styles.analysisValue}>{analysisResult.type}</Text>
                  </View>
                  <View style={styles.analysisItem}>
                    <Text style={styles.analysisLabel}>Color:</Text>
                    <Text style={styles.analysisValue}>{analysisResult.color}</Text>
                  </View>
                  <View style={styles.analysisItem}>
                    <Text style={styles.analysisLabel}>Formality:</Text>
                    <Text style={styles.analysisValue}>{analysisResult.formality}</Text>
                  </View>
                  <View style={styles.analysisItem}>
                    <Text style={styles.analysisLabel}>Comfort:</Text>
                    <Text style={styles.analysisValue}>{analysisResult.comfort_level}/5</Text>
                  </View>
                  <View style={styles.analysisItem}>
                    <Text style={styles.analysisLabel}>Seasons:</Text>
                    <Text style={styles.analysisValue}>{analysisResult.season.join(', ')}</Text>
                  </View>
                  <View style={styles.analysisItem}>
                    <Text style={styles.analysisLabel}>Tags:</Text>
                    <View style={styles.tagContainer}>
                      {analysisResult.tags.map((tag: string, index: number) => (
                        <View key={index} style={styles.tag}>
                          <Text style={styles.tagText}>{tag}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.primaryButton}
                  onPress={resetForm}
                >
                  <Ionicons name="add" size={24} color="#fff" />
                  <Text style={styles.primaryButtonText}>Add Another Item</Text>
                </TouchableOpacity>
              </View>
            )}

            {!analysisResult && !analyzing && (
              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={resetForm}
              >
                <Text style={styles.secondaryButtonText}>Cancel</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        <View style={styles.tipCard}>
          <Ionicons name="information-circle" size={20} color="#4a90e2" />
          <View style={styles.tipContent}>
            <Text style={styles.tipTitle}>Photography Tips</Text>
            <Text style={styles.tipText}>
              • Use good lighting{"\n"}
              • Lay items flat or hang them{"\n"}
              • Ensure the full item is visible{"\n"}
              • Avoid cluttered backgrounds
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  header: {
    marginBottom: 24,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#888',
  },
  uploadSection: {
    marginBottom: 24,
  },
  uploadPlaceholder: {
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#333',
    borderStyle: 'dashed',
    padding: 48,
    alignItems: 'center',
    marginBottom: 24,
  },
  uploadText: {
    fontSize: 16,
    color: '#888',
    marginTop: 16,
  },
  buttonGroup: {
    gap: 12,
  },
  primaryButton: {
    backgroundColor: '#4a90e2',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  secondaryButton: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#4a90e2',
  },
  secondaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#4a90e2',
  },
  previewSection: {
    marginBottom: 24,
  },
  imagePreview: {
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#333',
  },
  previewImage: {
    width: '100%',
    height: 400,
  },
  analyzingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  analyzingText: {
    fontSize: 16,
    color: '#fff',
    marginTop: 16,
  },
  analysisCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  analysisHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  analysisTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  analysisList: {
    gap: 16,
    marginBottom: 24,
  },
  analysisItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  analysisLabel: {
    fontSize: 14,
    color: '#888',
    width: 100,
  },
  analysisValue: {
    fontSize: 14,
    color: '#fff',
    flex: 1,
    textTransform: 'capitalize',
  },
  tagContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    flex: 1,
  },
  tag: {
    backgroundColor: '#2a2a2a',
    borderRadius: 6,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  tagText: {
    fontSize: 12,
    color: '#4a90e2',
  },
  tipCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    gap: 12,
    borderWidth: 1,
    borderColor: '#333',
  },
  tipContent: {
    flex: 1,
  },
  tipTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 8,
  },
  tipText: {
    fontSize: 13,
    color: '#888',
    lineHeight: 20,
  },
});